import { describe, it, expect } from 'vitest';
import { clientMatcher, matchesText, foldRange } from './search';

// Invented people only.
const ana = { nombre: 'María Ánjeles Núñez', email: 'Maria.N@example.com', telefono: '+34 600 11 22 33' };

describe('clientMatcher', () => {
  it('ignores accents and case', () => {
    expect(clientMatcher('maria anjeles')(ana)).toBe(true);
    expect(clientMatcher('NUÑEZ')(ana)).toBe(true);
    expect(clientMatcher('maria.n@')(ana)).toBe(true);
    expect(clientMatcher('pedro')(ana)).toBe(false);
  });

  it('compares phones by their digits', () => {
    expect(clientMatcher('600112233')(ana)).toBe(true);
    expect(clientMatcher('600 11 22')(ana)).toBe(true);
    expect(clientMatcher('0034600112233')(ana)).toBe(true);
    expect(clientMatcher('611')(ana)).toBe(false);
  });

  it('matches everyone with an empty query', () => {
    expect(clientMatcher('  ')(ana)).toBe(true);
  });
});

describe('matchesText', () => {
  it('ignores accents and case in any of the texts', () => {
    expect(matchesText('jose')('NP-2026-001', 'José Pérez')).toBe(true);
    expect(matchesText('JOSÉ')('jose')).toBe(true);
    expect(matchesText('ana')('José', undefined)).toBe(false);
    expect(matchesText(' ')('José')).toBe(true);
  });
});

describe('foldRange', () => {
  it('gives the position in the original text', () => {
    const cut = (text, q) => { const r = foldRange(text, q); return r && text.slice(...r); };
    expect(cut('María José Pérez', 'jose')).toBe('José');
    expect(cut('María José Pérez', 'perez')).toBe('Pérez');
    expect(cut('Mari\u0301a Gil', 'maria')).toBe('Mari\u0301a');
    expect(cut('Ana', 'x')).toBeNull();
    expect(cut('Ana', '')).toBeNull();
  });
});
