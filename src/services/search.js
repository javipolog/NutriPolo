/**
 * search.js — NutriPolo
 * Client search shared by the Clients list and the command palette (Ctrl+K):
 * without accents or case ("maria" finds "María") and phones compared by
 * their digits ("600 11 22 33", "+34600112233" and "600112233" are the same).
 * Any other search box compares with `foldText` / `matchesText` too.
 */

export const foldText = (s) => String(s ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .trim();

/** A matcher for `query`: true when any of the texts contains it. */
export function matchesText(query) {
  const q = foldText(query);
  return (...texts) => !q || texts.some(x => foldText(x).includes(q));
}

/**
 * Where `query` is in `text` as [start, end] (to highlight it), or null.
 * Found without accents, but the positions are those of the original text.
 */
export function foldRange(text, query) {
  const q = foldText(query);
  if (!q) return null;
  let folded = '';
  const at = [];   // index in `text` of each folded character
  const chars = String(text ?? '');
  for (let i = 0; i < chars.length; i += 1) {
    const base = chars[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (const ch of base) { folded += ch; at.push(i); }
  }
  const from = folded.indexOf(q);
  return from === -1 ? null : [at[from], at[from + q.length] ?? chars.length];
}

const phoneDigits = (s) => {
  let d = String(s ?? '').replace(/\D/g, '');
  if (d.startsWith('0034')) d = d.slice(4);
  else if (d.startsWith('34') && d.length === 11) d = d.slice(2);
  return d;
};

/** A matcher for `query`: true for clients whose name, email or phone fits. */
export function clientMatcher(query) {
  const q = foldText(query);
  const digits = phoneDigits(query);
  if (!q) return () => true;
  return (client) =>
    foldText(client?.nombre).includes(q)
    || foldText(client?.email).includes(q)
    || (digits.length >= 3 && [client?.telefono, client?.whatsapp].some(p => phoneDigits(p).includes(digits)));
}
