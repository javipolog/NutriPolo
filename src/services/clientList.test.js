import { describe, it, expect } from 'vitest';
import { sortClients } from './clientList.js';

const clients = [
  { id: 'z', nombre: 'Zoe', fechaAlta: '2026-01-10' },
  { id: 'a', nombre: 'Ángel', fechaAlta: '2026-03-01' },
  { id: 'b', nombre: 'berta', fechaAlta: '2026-02-01' },
];
const visits = new Map([['z', '2026-05-01'], ['b', '2026-06-01']]);
const ids = (order) => sortClients(clients, order, visits).map(c => c.id).join('');

describe('sortClients', () => {
  it('by name, without accents or case', () => expect(ids('nombre')).toBe('abz'));
  it('latest visit first', () => expect(ids('visita')).toBe('bza'));
  it('longest without a visit first', () => expect(ids('sinVisita')).toBe('azb'));
  it('newest client first', () => expect(ids('alta')).toBe('abz'));
  it('by name when the order is unknown, leaving the list alone', () => {
    expect(ids(undefined)).toBe('abz');
    expect(clients[0].id).toBe('z');
  });
});
