/**
 * planificacion.js — NutriPolo
 * =================================
 * Model de la "planificació" setmanal (el format que abans es feia a Canva):
 * opcions d'esmorzar / mig matí / berenar, guia de quantitats, menú de
 * dilluns a diumenge amb dues opcions (A/B) per dinar i sopar, i productes.
 *
 * Tot és pur (sense store ni Tauri) perquè es pugui provar i reutilitzar
 * des de l'editor i el generador de PDF. La part de nutrició esportiva
 * (`tipo: 'deportiva'`) és a deportiva.js.
 */

import {
  isDeportiva, normalizeSport, copySport, sessionHasContent, competicionBlocks, TIPO_DEPORTIVA, TIPO_GENERAL, emptyDeporte,
  DEFAULT_CANTIDADES_DEPORTE, DEFAULT_CANTIDADES_DEPORTE_NOTA,
} from './deportiva';

export const PLAN_FORMAT = 'planificacion';

// Seccions d'opcions (taula títol + aliments)
export const OPTION_SECTIONS = ['desayunos', 'mediaManana', 'merienda'];

// Ordre de les seccions al PDF i a l'índex de la portada. `entrenos` i
// `competicion` només surten a les planificacions esportives.
export const SECTION_ORDER = ['desayunos', 'mediaManana', 'merienda', 'entrenos', 'cantidades', 'menu', 'productos', 'competicion'];

/**
 * Ordre de les seccions d'una planificació (`plan.orden`, triat a l'editor):
 * les conegudes en l'ordre desat, sense repetides, i les que hi falten
 * (p. ex. una secció nova de l'app) just després de la que les precedeix
 * a l'ordre per defecte.
 */
export function normalizeOrder(orden) {
  const out = [...new Set((Array.isArray(orden) ? orden : []).filter(k => SECTION_ORDER.includes(k)))];
  SECTION_ORDER.forEach((k, i) => {
    if (out.includes(k)) return;
    const prev = SECTION_ORDER.slice(0, i).reverse().find(x => out.includes(x));
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, k);
  });
  return out;
}

/** Mou `key` una posició (dir = -1 / 1) entre les seccions `visible`; les amagades no compten. */
export function moveSection(orden, key, dir, visible = SECTION_ORDER) {
  const order = normalizeOrder(orden);
  const shown = order.filter(k => visible.includes(k));
  const j = shown.indexOf(key) + dir;
  if (shown.indexOf(key) < 0 || j < 0 || j >= shown.length) return order;
  const a = order.indexOf(key);
  const b = order.indexOf(shown[j]);
  [order[a], order[b]] = [order[b], order[a]];
  return order;
}

/** Porta `key` al lloc de `target` (arrossegant): les altres es desplacen una posició. */
export function moveSectionTo(orden, key, target) {
  const order = normalizeOrder(orden);
  const from = order.indexOf(key);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return order;
  order.splice(from, 1);
  order.splice(to, 0, key);
  return order;
}

export const isDefaultOrder = (orden) => normalizeOrder(orden).every((k, i) => k === SECTION_ORDER[i]);

export const WEEK_DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
export const MENU_SLOTS = ['comida', 'cena'];
export const MENU_VARIANTS = ['a', 'b'];

const uid = () => (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

/** Línies no buides d'un text multilínia ("un aliment per línia"). */
export function linesOf(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*[-•·*]\s+/, '').trim())
    .filter(Boolean);
}

export const emptyDish = () => ({ titulo: '', alimentos: '', receta: '' });
export const emptyOption = () => ({ id: uid(), titulo: '', alimentos: '', nota: '', entreno: '' });

export const isDishEmpty = (d) => !d || (!String(d.titulo || '').trim() && !linesOf(d.alimentos).length);

export function emptyWeek() {
  return WEEK_DAYS.map(id => ({
    id,
    comida: { a: emptyDish(), b: emptyDish() },
    cena:   { a: emptyDish(), b: emptyDish() },
  }));
}

// Guia de quantitats per defecte: és la que es feia servir a Canva.
export const DEFAULT_CANTIDADES = [
  { titulo: 'Cereales, legumbres y tubérculos', texto: 'Pan: 60 g\nPasta o arroz: 55 g en seco\nQuinoa: 40 g en seco o 180 g cocida\nPatata/boniato: 200 g crudo (mediodía) o 100 g (noche)\nAvena (u otros cereales): 35 g\nLegumbres: 50 g en seco o 180 g cocidas' },
  { titulo: 'Carne', texto: 'Carne roja: ternera 120 g, carne picada 80 g\nCarne blanca (pollo, pavo, conejo): 130 g crudo o 100 g cocinado\nJamón serrano: 2 lonchas\nJamón cocido/pavo: 2 lonchas grandes' },
  { titulo: 'Pescado', texto: 'Pescado azul (atún, salmón): 130 g crudo\nPescado blanco (merluza, dorada): 170 g crudo o 150 g cocido\nAtún enlatado: 1-2 latas\nMarisco (mejillones, gambas…): 150 g crudo' },
  { titulo: 'Frutas, verduras y hortalizas', texto: 'Toma la cantidad que te apetezca\nLas raciones son de 100-200 g\nAsegura medio plato de verduras' },
  { titulo: 'Lácteos y derivados', texto: 'Leche: 150 ml\nYogur: 125-170 g\nQuesos frescos: 30-40 g\nQuesos curados/semi: 20 g' },
  { titulo: 'Huevos', texto: '1-2 huevos' },
  { titulo: 'Grasas', texto: 'Aceite de oliva: 1 cucharada sopera\nMantequilla: 1 cucharada de postre\nFrutos secos: 1 puñado (15 g)\nAguacate: 1/4\nCremas de frutos secos: 1 cucharada sopera (15-20 g)' },
  { titulo: 'Salsas', texto: 'Mayonesa (ocasional), salsa de soja, salsa césar…: 1 o 2 cucharadas' },
];

export const DEFAULT_CANTIDADES_NOTA =
  'Esta es la cantidad aproximada de una ración para ti. No es el total diario, sino la cantidad que tienes que poner más o menos cada vez que tomes ese alimento.';

const GUIA_GENERAL = { nota: DEFAULT_CANTIDADES_NOTA, grupos: DEFAULT_CANTIDADES };
const GUIA_DEPORTE = { nota: DEFAULT_CANTIDADES_DEPORTE_NOTA, grupos: DEFAULT_CANTIDADES_DEPORTE };

/** La guia `from` de la plantilla, si no s'ha tocat, passa a ser la `to`; una de retocada es queda. */
function swapGuide(cantidades, from, to) {
  const grupos = cantidades?.grupos || [];
  const untouched = grupos.length === from.grupos.length
    && grupos.every((g, i) => g.titulo === from.grupos[i].titulo && g.texto === from.grupos[i].texto);
  if (!untouched) return cantidades;
  return {
    ...cantidades,
    nota: cantidades.nota === from.nota ? to.nota : cantidades.nota,
    grupos: to.grupos.map(g => ({ ...g, id: uid() })),
  };
}

/**
 * Canvia una planificació entre general i esportiva. La guia de quantitats de
 * la plantilla passa a la del tipus nou (les racions d'esportista no es queden
 * en una dieta general) i, en passar a esportiva, s'hi posa `peso` si no en
 * tenia. La resta de seccions esportives només s'amaguen.
 */
export function setPlanTipo(plan, tipo, { peso } = {}) {
  if (tipo !== TIPO_DEPORTIVA) {
    return { ...plan, tipo: TIPO_GENERAL, cantidades: swapGuide(plan.cantidades, GUIA_DEPORTE, GUIA_GENERAL) };
  }
  const deporte = { ...(plan.deporte || {}) };
  if (!String(deporte.peso || '').trim() && peso) deporte.peso = String(peso);
  return { ...plan, tipo: TIPO_DEPORTIVA, deporte, cantidades: swapGuide(plan.cantidades, GUIA_GENERAL, GUIA_DEPORTE) };
}

export const DEFAULT_MENU_NOTAS = [
  'Utiliza UNA cucharada (10 ml) de aceite de oliva virgen extra aprox. para todas las comidas',
  'Especias al gusto (ajo en polvo, orégano, cebolla, pimentón…)',
  'Postre opcional: pieza de fruta',
  'Prioriza beber agua con las comidas',
].join('\n');

export const DEFAULT_SECCIONES = {
  desayunos: true, mediaManana: true, merienda: true, entrenos: true, cantidades: true, menu: true, productos: true, competicion: true,
};

/** Número de la següent planificació del client (1, 2, 3…). */
export function nextPlanNumber(plans, clienteId) {
  const nums = (plans || [])
    .filter(p => p.formato === PLAN_FORMAT && p.clienteId === clienteId)
    .map(p => Number(p.numero) || 0);
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

/** Última planificació del client (la de número més alt). */
export function latestPlanificacion(plans, clienteId) {
  return (plans || [])
    .filter(p => p.formato === PLAN_FORMAT && p.clienteId === clienteId)
    .sort((a, b) => (Number(b.numero) || 0) - (Number(a.numero) || 0)
      || (b.fechaInicio || '').localeCompare(a.fechaInicio || ''))[0] || null;
}

const cloneOptions = (sec) => ({
  ...sec,
  opciones: (sec?.opciones || []).map(o => ({ ...o, id: uid() })),
  productos: [...(sec?.productos || [])],
});

/** Contingut (sense metadades) d'una planificació, copiat amb ids nous. */
export function copyContent(src) {
  return {
    secciones: { ...DEFAULT_SECCIONES, ...(src.secciones || {}) },
    desayunos: cloneOptions(src.desayunos),
    mediaManana: cloneOptions(src.mediaManana),
    merienda: cloneOptions(src.merienda),
    cantidades: {
      nota: src.cantidades?.nota ?? DEFAULT_CANTIDADES_NOTA,
      grupos: (src.cantidades?.grupos || []).map(g => ({ ...g, id: uid() })),
    },
    menu: {
      notas: src.menu?.notas ?? DEFAULT_MENU_NOTAS,
      dias: normalizeWeek(src.menu?.dias),
    },
    productos: [...(src.productos || [])],
    orden: normalizeOrder(src.orden),
    ...copySport(src),
  };
}

/** Seccions que es poden copiar d'una planificació (les esportives, només d'una esportiva). */
export function copyableSections(src) {
  return SECTION_ORDER.filter(k => (k !== 'entrenos' && k !== 'competicion') || isDeportiva(src));
}

/**
 * Copia a `target` només les seccions `keys` de `src` (ids nous); la resta de
 * `target` no es toca. Si es copien totes, és una còpia sencera: també l'ordre,
 * el tipus i les seccions esportives (buides si `src` és general). Copiar entrenaments o competició d'una
 * esportiva fa esportiva la de destinació. El pes no es copia mai (pot ser
 * d'un altre client): es queda el de `target` o, si no en té, `peso`.
 */
export function copySections(target, src, keys, { peso = '' } = {}) {
  const c = copyContent(src);
  const pick = new Set(keys);
  const next = { ...target, secciones: { ...DEFAULT_SECCIONES, ...(target.secciones || {}) } };
  SECTION_ORDER.forEach(k => {
    if (!pick.has(k)) return;
    const field = k === 'entrenos' ? 'sesiones' : k;
    next[field] = c[field];
    next.secciones[k] = c.secciones[k];
  });
  if (copyableSections(src).every(k => pick.has(k))) {
    // Còpia sencera: també les seccions esportives (buides si l'origen és general),
    // perquè no en quedin d'amagades que tornin en passar a esportiva
    Object.assign(next, { orden: c.orden, tipo: c.tipo, deporte: c.deporte, sesiones: c.sesiones, competicion: c.competicion });
    next.secciones.entrenos = c.secciones.entrenos;
    next.secciones.competicion = c.secciones.competicion;
  } else if (c.tipo === TIPO_DEPORTIVA && (pick.has('entrenos') || pick.has('competicion'))) {
    next.tipo = TIPO_DEPORTIVA;
    next.deporte = { ...emptyDeporte(), ...(target.deporte || {}) };
    if (!String(next.deporte.disciplina || '').trim()) next.deporte.disciplina = c.deporte.disciplina;
  }
  next.deporte = { ...emptyDeporte(), ...(next.deporte || {}), peso: target.deporte?.peso || (peso ? String(peso) : '') };
  return next;
}

/** Garanteix els 7 dies amb A/B per dinar i sopar, conservant el que hi hagi. */
export function normalizeWeek(dias) {
  const byId = Object.fromEntries((dias || []).map(d => [d.id, d]));
  return WEEK_DAYS.map(id => {
    const d = byId[id] || {};
    const slot = (s) => ({
      a: { ...emptyDish(), ...(d[s]?.a || {}) },
      b: { ...emptyDish(), ...(d[s]?.b || {}) },
    });
    return { id, comida: slot('comida'), cena: slot('cena') };
  });
}

export function defaultContent() {
  return {
    secciones: { ...DEFAULT_SECCIONES },
    desayunos: { opciones: [emptyOption()], nota: '', productos: [] },
    mediaManana: { opciones: [emptyOption()], nota: '', productos: [] },
    merienda: { opciones: [emptyOption()], nota: '', productos: [] },
    cantidades: {
      nota: DEFAULT_CANTIDADES_NOTA,
      grupos: DEFAULT_CANTIDADES.map(g => ({ ...g, id: uid() })),
    },
    menu: { notas: DEFAULT_MENU_NOTAS, dias: emptyWeek() },
    productos: [],
    orden: [...SECTION_ORDER],
    tipo: 'general',
    deporte: emptyDeporte(),
    sesiones: [],
    competicion: null,
  };
}

/**
 * Nova planificació per a un client. Si hi ha `base` (normalment l'última
 * del client) se'n copia el contingut, perquè només calgui retocar-lo.
 * `peso` (l'últim pesatge) és el de les xifres per kg si és esportiva.
 */
export function createPlanificacion({ clienteId, plans, base, today, peso }) {
  const numero = nextPlanNumber(plans, clienteId);
  const content = base ? copyContent(base) : defaultContent();
  if (content.tipo === TIPO_DEPORTIVA && peso) content.deporte = { ...content.deporte, peso: String(peso) };
  return {
    formato: PLAN_FORMAT,
    clienteId,
    numero,
    nombre: `Planificación ${numero}`,
    fechaInicio: today || '',
    fechaFin: '',
    estado: 'borrador',
    objetivos: '',
    observaciones: '',
    ...content,
  };
}

/** Planificació llegible pel generador encara que li faltin camps. */
export function normalizePlanificacion(plan) {
  const base = defaultContent();
  const sec = (k) => ({ ...base[k], ...(plan?.[k] || {}), opciones: plan?.[k]?.opciones || [] });
  return {
    ...plan,
    secciones: { ...DEFAULT_SECCIONES, ...(plan?.secciones || {}) },
    desayunos: sec('desayunos'),
    mediaManana: sec('mediaManana'),
    merienda: sec('merienda'),
    cantidades: { ...base.cantidades, ...(plan?.cantidades || {}), grupos: plan?.cantidades?.grupos || [] },
    menu: { notas: plan?.menu?.notas ?? '', dias: normalizeWeek(plan?.menu?.dias) },
    productos: plan?.productos || [],
    orden: normalizeOrder(plan?.orden),
    ...normalizeSport(plan),
  };
}

const hasOptions = (sec) => (sec?.opciones || []).some(o => o.titulo?.trim() || linesOf(o.alimentos).length);

export function menuHasContent(menu) {
  return (menu?.dias || []).some(d => MENU_SLOTS.some(s => MENU_VARIANTS.some(v => !isDishEmpty(d[s]?.[v]))));
}

/** Seccions que surten al PDF: activades i amb contingut. */
export function visibleSections(plan, productsById = {}) {
  const p = normalizePlanificacion(plan);
  return p.orden.filter(k => {
    if (!p.secciones[k]) return false;
    if (OPTION_SECTIONS.includes(k)) return hasOptions(p[k]);
    if (k === 'cantidades') return p.cantidades.grupos.some(g => g.titulo?.trim() || linesOf(g.texto).length);
    if (k === 'menu') return menuHasContent(p.menu);
    if (k === 'productos') return p.productos.some(id => productsById[id]);
    if (k === 'entrenos') return isDeportiva(p) && p.sesiones.some(sessionHasContent);
    if (k === 'competicion') return isDeportiva(p) && competicionBlocks(p.competicion).length > 0;
    return false;
  });
}

/** Enllaç de recepta segur (només http/https); afegeix https:// si falta. */
export function safeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Clau d'un plat per títol (sense majúscules, accents ni espais de més). */
export const dishKey = (title) => fold(String(title || '').trim()).replace(/\s+/g, ' ');

// ── Resum d'ingredients d'una recepta ────────────────────────
// Al menú només hi va el que és clau i sense quantitats (com es feia a
// Canva: "Sepia / Patata / Cebolla, tomate"); la recepta completa és a l'enllaç.
const NUM = '(?:\\d+\\s*\\/\\s*\\d+|\\d+(?:[.,]\\d+)?\\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔]|(?:unas?|unos?|medi[oa]s?)\\b)(?:\\s*(?:-|a|y)\\s*(?:\\d+(?:[.,]\\d+)?|[½¼¾]))?';
const UNIT = '(?:k?g|gr|gramos?|kilos?|m?l|cl|litros?|cucharad(?:it)?as?|cdas?|cdtas?|tazas?|vas(?:it)?os?|pizcas?|dientes?|hojas?|latas?|botes?|tarros?|puñados?|lonchas?|rodajas?|ramitas?|ramas?|chorr(?:it)?os?|sobres?|filetes?|rebanadas?|unidad(?:es)?|piezas?|trozos?|paquetes?|bolsas?|nidos?|lomos?|medidas?(?: de yogur)?)\\b\\.?(?:\\s+(?:soperas?|de postre|pequeñas?|grandes?|colmadas?|rasas?))?(?:\\s+aprox\\.?)?';
// Una unitat sense número només és quantitat si va seguida de "de" ("Hojas de laurel", però no "Lomo fresco")
const QTY_RE = new RegExp(`^(?:(?:${NUM})\\s*(?:${UNIT})?|(?:${UNIT})(?=\\s*del?\\s))\\s*(?:del?\\s+)?`, 'i');
const PREP_RE = /\s+(?:para|por persona|al gusto|a gusto|cortad[oa]s?|troceado?s?|pelad[oa]s?|lavad[oa]s?|laminad[oa]s?|en (?:dados|rodajas|tiras|láminas|trozos|juliana))\b.*$/i;
const SIZE_RE = /\s+(?:grandes?|median[oa]s?|pequeñ[oa]s?|calientes?|frí[oa]s?|templad[oa]s?|madur[oa]s?)(?=\s|$)/gi;
// Bàsics de rebost: no aporten res al menú
const PANTRY_RE = /^(?:sal|pimienta|a?ceite|aove|agua|caldo|vino|vinagre|harina(?! de)|maicena|levadura|bicarbonato|azucar|edulcorante|ajos?|especias|hierbas|pimenton|comino|oregano|tomillo|laurel|romero|perejil|cilantro|albahaca|eneldo|curcuma|canela|nuez moscada|azafran|curry|cayena|guindilla|(?:cebolla|jengibre) en polvo|esencia|extracto)\b/;
const SOFRITO_RE = /^(?:cebolla|cebolleta|puerro|zanahoria|pimiento|tomate|calabacin|berenjena|champinon|seta|apio)/;

/** "800 g de ternera para guisar, cortada en dados" → "ternera". */
function ingredientName(line) {
  let s = String(line || '').replace(/\([^)]*\)/g, ' ').split(',')[0];
  s = s.split(/\s+o\s+(?=[\d½¼¾])/)[0];
  s = s.trim().replace(QTY_RE, '').replace(PREP_RE, '').replace(SIZE_RE, '');
  return s.replace(/\s+/g, ' ').replace(/[\s–—-]+$/, '').trim();
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Ingredients clau d'una recepta per al menú: sense quantitats, sense
 * bàsics de rebost ni opcionals, i les verdures de sofrit en una sola línia.
 */
export function summarizeIngredients(lines, max = 6) {
  const all = (lines || []).filter(l => !/:\s*$/.test(String(l))).map(l => ({ raw: fold(l), name: ingredientName(l) })).filter(x => x.name);
  const seen = new Set();
  const out = [];
  let sofrito = null;
  for (const { raw, name } of all) {
    const k = fold(name);
    if (seen.has(k) || /opcional|al gusto|a gusto/.test(raw) || PANTRY_RE.test(k)) continue;
    seen.add(k);
    if (SOFRITO_RE.test(k)) {
      if (!sofrito) { sofrito = []; out.push(sofrito); }
      sofrito.push(name);
    } else {
      out.push(name);
    }
  }
  const result = out.map(x => (Array.isArray(x) ? x.map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n)).join(', ') : x)).map(capitalize);
  return result.length ? result.slice(0, max) : all.slice(0, 3).map(x => capitalize(x.name));
}

/**
 * Aliments de la planificació (opcions i menú), sense quantitats, sense
 * bàsics de rebost i un sol cop cadascun, en l'ordre en què surten. Són els
 * que es poden lligar a una foto de la biblioteca de productes.
 * @returns {{ nombre: string, key: string }[]}
 */
export function planFoods(plan) {
  const p = normalizePlanificacion(plan);
  const lines = [
    ...OPTION_SECTIONS.flatMap(k => p[k].opciones.flatMap(o => linesOf(o.alimentos))),
    ...(isDeportiva(p) ? p.sesiones.flatMap(s => s.opciones.flatMap(o => linesOf(o.alimentos))) : []),
    ...p.menu.dias.flatMap(d => MENU_SLOTS.flatMap(s => MENU_VARIANTS.flatMap(v => linesOf(d[s][v].alimentos)))),
  ];
  const byKey = new Map();
  for (const line of lines) {
    if (/:\s*$/.test(line) || /al gusto|a gusto|que quieras|que te apetezca/.test(fold(line))) continue;
    // "Opcional: …", "Ej.: …" i l'asterisc de producte concret no formen part del nom
    const name = ingredientName(line.replace(/^[^:\d]{1,12}:\s*/, '').replace(/\*/g, ''));
    const key = dishKey(name);
    if (!key || PANTRY_RE.test(key) || byKey.has(key)) continue;
    byKey.set(key, { nombre: capitalize(name), key });
  }
  return [...byKey.values()];
}

/** Ingredients resumits d'una recepta de la web, un per línia. */
export const webRecipeFoods = (r) => summarizeIngredients(r.ingredientes || []).join('\n');

const sameFoods = (a, b) => linesOf(a).join('\n') === linesOf(b).join('\n');

/**
 * Plats i opcions d'una planificació per desar a "Mis recetas": els que
 * tenen títol i aliments. Una recepta de la web sense retocar (resum o llista
 * completa) no s'hi desa, perquè ja surt a la pestanya de la web.
 * @returns {{ titulo, alimentos, receta?, nota? }[]}
 */
export function collectOwnRecipes(plan, webRecipes = []) {
  const byTitle = new Map(webRecipes.map(r => [dishKey(r.titulo), r]));
  const byUrl = new Map(webRecipes.filter(r => r.url).map(r => [r.url, r]));
  const out = [];
  const add = (d, extra) => {
    const titulo = String(d?.titulo || '').trim();
    if (!titulo || !linesOf(d.alimentos).length) return;
    const web = byTitle.get(dishKey(titulo)) || byUrl.get(String(d.receta || '').trim());
    if (web && (sameFoods(d.alimentos, webRecipeFoods(web)) || sameFoods(d.alimentos, (web.ingredientes || []).join('\n')))) return;
    out.push({ titulo, alimentos: d.alimentos, ...extra });
  };
  for (const d of plan?.menu?.dias || []) {
    for (const s of MENU_SLOTS) for (const v of MENU_VARIANTS) {
      const dish = d[s]?.[v];
      add(dish, { receta: String(dish?.receta || '').trim() });
    }
  }
  // An option's note is about this patient ("pan sin gluten, es celíaca"):
  // it stays in this plan and never goes to the shared list, where it would
  // show up in another patient's plan. A note already in the list is kept.
  for (const k of OPTION_SECTIONS) for (const o of plan?.[k]?.opciones || []) add(o, {});
  if (isDeportiva(plan)) for (const s of plan.sesiones || []) for (const o of s.opciones || []) add(o, {});
  return out;
}

/**
 * Afegeix o actualitza receptes a "Mis recetas" (per títol, l'última mana).
 * Retorna la mateixa llista si no canvia res.
 */
export function mergeOwnRecipes(list = [], entries = [], now = new Date().toISOString()) {
  let out = list;
  for (const e of entries) {
    const i = out.findIndex(r => dishKey(r.titulo) === dishKey(e.titulo));
    if (i < 0) {
      out = [...out, { id: uid(), receta: '', nota: '', ...e, updatedAt: now }];
    } else if (Object.keys(e).some(k => out[i][k] !== e[k])) {
      out = out.map((r, j) => (j === i ? { ...r, ...e, updatedAt: now } : r));
    }
  }
  return out;
}

/**
 * Afegeix a "Mis recetas" les receptes que encara no hi són (per títol); les
 * que ja hi ha no es toquen. Retorna la mateixa llista si no n'afegeix cap.
 */
export function addMissingRecipes(list = [], seeds = [], now = new Date().toISOString()) {
  const known = new Set(list.map(r => dishKey(r.titulo)));
  const added = [];
  for (const s of seeds) {
    const k = dishKey(s.titulo);
    if (!k || known.has(k) || !linesOf(s.alimentos).length) continue;
    known.add(k);
    added.push({ id: uid(), titulo: s.titulo.trim(), alimentos: s.alimentos, receta: s.receta || '', nota: s.nota || '', updatedAt: now });
  }
  return added.length ? [...list, ...added] : list;
}

/**
 * Firma d'una recepta de la llavor ("titulo\nalimentos\nreceta", FNV-1a de
 * 32 bits en hex), per reconèixer-la mentre no s'hagi tocat. La mateixa que
 * calcula scripts/recetas/build-recetas.py.
 */
export function seedSignature(r) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(`${r.titulo}\n${r.alimentos}\n${r.receta || ''}`)) {
    h = Math.imul(h ^ b, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Canvia les receptes d'una llavor antiga que no s'han tocat per la versió
 * nova: `oldToNew` va de la firma antiga a l'índex a `seeds` (-1 si s'ha
 * tret). La nova conserva l'id; les tocades o esborrades es queden com estan.
 */
export function replaceSeedRecipes(list = [], oldToNew = {}, seeds = [], now = new Date().toISOString()) {
  const idByNew = new Map();
  const kept = list.filter(r => {
    const i = oldToNew[seedSignature(r)];
    if (i === undefined) return true;
    if (i >= 0 && seeds[i] && !idByNew.has(i)) idByNew.set(i, r.id);
    return false;
  });
  if (kept.length === list.length) return list;
  const known = new Set(kept.map(r => dishKey(r.titulo)));
  const added = [...idByNew]
    .filter(([i]) => !known.has(dishKey(seeds[i].titulo)))
    .map(([i, id]) => ({ id, titulo: seeds[i].titulo, alimentos: seeds[i].alimentos, receta: seeds[i].receta || '', nota: seeds[i].nota || '', updatedAt: now }));
  return [...kept, ...added];
}

/**
 * Plats i opcions coneguts, per títol, per autocompletar-ne els ingredients.
 * Manen "Mis recetas" (`planLibrary.recetas`); després, les receptes de la web.
 * @returns {{ titles: string[], find(title): { alimentos, receta?, nota?, web? } | null }}
 */
export function buildDishIndex(ownRecipes = [], webRecipes = []) {
  const map = new Map();
  const add = (titulo, entry) => {
    const k = dishKey(titulo);
    if (k && linesOf(entry.alimentos).length && !map.has(k)) map.set(k, { titulo: titulo.trim(), ...entry });
  };
  for (const r of ownRecipes) add(r.titulo, { alimentos: r.alimentos || '', receta: r.receta || '', nota: r.nota || '' });
  for (const r of webRecipes) add(r.titulo, { alimentos: webRecipeFoods(r), receta: r.url || '', web: true });
  return {
    titles: [...map.values()].map(e => e.titulo).sort((a, b) => a.localeCompare(b)),
    find: (title) => map.get(dishKey(title)) || null,
  };
}

/** Comptadors per a la llista de plans. */
export function planificacionStats(plan) {
  const p = normalizePlanificacion(plan);
  let platos = 0;
  p.menu.dias.forEach(d => MENU_SLOTS.forEach(s => MENU_VARIANTS.forEach(v => { if (!isDishEmpty(d[s][v])) platos++; })));
  const opciones = OPTION_SECTIONS.reduce((n, k) => n + p[k].opciones.filter(o => o.titulo?.trim()).length, 0)
    + (isDeportiva(p) ? p.sesiones.reduce((n, s) => n + s.opciones.filter(o => o.titulo?.trim()).length, 0) : 0);
  return { platos, opciones, productos: p.productos.length };
}
