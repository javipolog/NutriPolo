// Notes of the GitHub release, from the What's New of the app (in Spanish):
// they are what the update notice shows.
//
// Usage: node scripts/release-notes.mjs            # print them
//        node scripts/release-notes.mjs --output   # also as the `notes` output of a workflow step

import { appendFileSync, readFileSync } from 'node:fs';
import { WHATS_NEW } from '../src/whatsNew.js';

const i18n = readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8');
// Spanish is the first language of the file: the first match is the Spanish one
const titles = WHATS_NEW.map((key) => {
  const m = i18n.match(new RegExp(`${key}_title:\\s*(['"])(.*?)\\1,`));
  if (!m) throw new Error(`${key}_title not found in src/i18n.js`);
  return m[2];
});
const notes = ['Novedades:', ...titles.map(title => `- ${title}`)].join('\n');

console.log(notes);
if (process.argv.includes('--output')) {
  appendFileSync(process.env.GITHUB_OUTPUT, `notes<<END_NOTES\n${notes}\nEND_NOTES\n`);
}
