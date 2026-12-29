import { describe, it, expect } from 'vitest';
import { clientExport, clientExportFileName } from './clientExport.js';

// Invented people only: no real patient data in tests.
const state = {
  config: { nombre: 'Nutri', smtp: { host: 'x' } },
  clients: [{ id: 'c1', nombre: 'Lucía Ferrer', notas: 'privado', alergias: ['nuez'] }, { id: 'c2', nombre: 'Otra' }],
  measurements: [{ id: 'm1', clienteId: 'c1', peso: 70 }, { id: 'm2', clienteId: 'c2', peso: 60 }],
  consultations: [{ id: 'k1', clienteId: 'c1', fecha: '2026-10-01', notasPrivadas: 'privado', notasCliente: 'agua', googleEventId: 'g1', reminders: {} }],
  nutritionPlans: [{ id: 'p1', clienteId: 'c1', nombre: 'Plan', observaciones: 'privado' }],
  invoices: [{ id: 'i1', clienteId: 'c2', numero: 'NP-1' }],
  clientDocuments: [{ id: 'd1', clienteId: 'c1', nombre: 'Analítica', fileName: 'a.pdf', storedFileName: 'secreto.pdf' }],
};

describe('clientExport', () => {
  it('gathers the data of that client only, without private notes or app bookkeeping', () => {
    const out = clientExport(state, 'c1');
    expect(out.paciente).toMatchObject({ nombre: 'Lucía Ferrer', alergias: ['nuez'] });
    expect(out.mediciones).toHaveLength(1);
    expect(out.consultas).toEqual([{ id: 'k1', clienteId: 'c1', fecha: '2026-10-01', notasCliente: 'agua' }]);
    expect(out.facturas).toEqual([]);
    expect(out.documentos[0]).toMatchObject({ nombre: 'Analítica', archivo: 'a.pdf' });
    expect(JSON.stringify(out)).not.toMatch(/privado|secreto|smtp|Otra/);
  });
  it('is null for an unknown client', () => expect(clientExport(state, 'nope')).toBeNull());
  it('names the file after the client', () => expect(clientExportFileName({ nombre: 'Lucía Ferrer Soto' })).toBe('datos-lucia-ferrer-soto.json'));
});
