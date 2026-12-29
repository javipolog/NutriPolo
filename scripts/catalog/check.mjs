// Stops a release (or the catalog workflow) when the generated catalog is
// missing foods, and says which ones, or when it has files that are not part
// of a catalog (everything in public/ ends up inside the app).
//
// Usage: node scripts/catalog/check.mjs

import { existsSync, readdirSync, readFileSync } from 'node:fs';

const MIN_RATIO = 0.95;
const root = new URL('../../', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));

if (!existsSync(new URL('public/catalog/foods.json', root))) {
  console.error('public/catalog/foods.json not found');
  process.exit(1);
}
const extra = readdirSync(new URL('public/catalog/', root), { recursive: true, withFileTypes: true })
  .filter(e => !e.isDirectory())
  .map(e => `${e.parentPath ?? e.path}/${e.name}`.replaceAll('\\', '/').split('/public/catalog/').pop().replace(/^\/+/, ''))
  .filter(p => !(p === 'foods.json' || /^images\/[\w.-]+\.jpg$/.test(p)));
if (extra.length) {
  console.error(`Unexpected files in the catalog: ${extra.slice(0, 10).join(', ')}`);
  process.exit(1);
}
const wanted = read('scripts/catalog/basics.json').grupos.flatMap(g => g.productos);
const foods = read('public/catalog/foods.json').alimentos;
const complete = new Set(foods
  .filter(f => f.imagen && existsSync(new URL(`public/catalog/images/${f.imagen}`, root)))
  .map(f => String(f.sourceId)));
const missing = wanted.filter(p => !complete.has(String(p.id)));

console.log(`Catalog: ${wanted.length - missing.length} of ${wanted.length} foods with photo`);
if (missing.length) {
  const list = missing.map(p => `${p.basico} (${p.id})`).join(', ');
  console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}Missing from the catalog: ${list}`);
}
if (wanted.length - missing.length < wanted.length * MIN_RATIO) {
  console.error('Catalog incomplete');
  process.exit(1);
}
