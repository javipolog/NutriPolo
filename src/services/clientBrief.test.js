import { describe, it, expect } from 'vitest';
import { clientBrief } from './clientBrief.js';

// Invented person: no real patient data in tests.
const client = {
  id: 'c1', nombre: 'Lucía Ferrer', genero: 'F', fechaNacimiento: '1990-01-01', altura: '165', nivelActividad: 'ligero',
  patologias: ['Hipotiroidismo'], restriccionesDieteticas: ['vegetariana'],
  energia: { objetivos: ['1.600', ''] },
  entrevista: { gustos: { pescado: { no: 'salmón' }, fruta: { si: 'plátano', no: ' ' } } },
};
const measurements = [{ fecha: '2026-10-01', peso: 70 }, { fecha: '2026-11-01', peso: 68.5 }, { fecha: '2026-12-01', cintura: 80 }];

describe('clientBrief', () => {
  it('sums up what matters for a plan', () => {
    const b = clientBrief(client, measurements);
    expect(b).toMatchObject({
      peso: 68.5, pesoFecha: '2026-11-01', objetivos: [1600],
      noGusta: [{ label: 'ent_g_pescado', text: 'salmón' }],
      gusta: [{ label: 'ent_g_fruta', text: 'plátano' }],
      salud: [{ label: 'client_pathologies', text: 'Hipotiroidismo' }],
      restricciones: ['vegetariana'],
    });
    expect(b.need).toBeGreaterThan(1500);
  });
  it('is nothing for a client without any of it', () => {
    expect(clientBrief({ id: 'c2', nombre: 'Ana' })).toBeNull();
    expect(clientBrief(undefined)).toBeNull();
  });
});
