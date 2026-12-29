import { describe, it, expect } from 'vitest';
import { hasEnded, appointmentsToClose, nextAppointment, overlapping, buildNextAppointment } from './dailyWork';

const now = new Date(2026, 9, 20, 12, 0);
const c = (over) => ({ id: 'x', clienteId: 'c1', fecha: '2026-10-20', hora: '10:00', duracion: 45, estado: 'programada', ...over });

describe('hasEnded', () => {
  it('waits for the end of the appointment, not its start', () => {
    expect(hasEnded(c({ hora: '11:15' }), {}, now)).toBe(true);
    expect(hasEnded(c({ hora: '11:30' }), {}, now)).toBe(false);
  });

  it('an all-day one ends with the day', () => {
    expect(hasEnded(c({ allDay: true, hora: '09:00' }), {}, now)).toBe(false);
    expect(hasEnded(c({ allDay: true, fecha: '2026-10-19' }), {}, now)).toBe(true);
  });
});

describe('appointmentsToClose', () => {
  it('lists past scheduled appointments with a patient, newest first', () => {
    const list = appointmentsToClose([
      c({ id: 'old', fecha: '2026-10-01' }),
      c({ id: 'today' }),
      c({ id: 'later', hora: '18:00' }),
      c({ id: 'done', estado: 'completada' }),
      c({ id: 'cancelled', estado: 'cancelada' }),
      c({ id: 'nobody', clienteId: null }),
    ], {}, now);
    expect(list.map(x => x.id)).toEqual(['today', 'old']);
  });
});

describe('nextAppointment', () => {
  it('finds the first later one of the same client', () => {
    const from = c({ id: 'now' });
    const list = [
      from,
      c({ id: 'before', fecha: '2026-10-01' }),
      c({ id: 'far', fecha: '2026-12-01' }),
      c({ id: 'near', fecha: '2026-11-03' }),
      c({ id: 'cancelled', fecha: '2026-10-25', estado: 'cancelada' }),
      c({ id: 'other', fecha: '2026-10-22', clienteId: 'c2' }),
    ];
    expect(nextAppointment(list, from).id).toBe('near');
    expect(nextAppointment([from], from)).toBeNull();
    expect(nextAppointment(list, { ...from, clienteId: '' })).toBeNull();
  });
});

describe('buildNextAppointment', () => {
  const types = ['Primera visita', 'Seguimiento'];

  it('keeps client, place and length, and never the notes', () => {
    const next = buildNextAppointment(
      c({ tipo: 'Revisión', locationId: 'l1', notasPrivadas: 'privado', notasCliente: 'nota', googleEventId: 'g1' }),
      { fecha: '2026-11-10', hora: '17:00' }, types);
    expect(next).toEqual({
      clienteId: 'c1', fecha: '2026-11-10', hora: '17:00', duracion: 45, locationId: 'l1',
      tipo: 'Revisión', estado: 'programada', notasPrivadas: '', notasCliente: '',
    });
  });

  it('a first visit is followed by a follow-up, if that type exists', () => {
    expect(buildNextAppointment(c({ tipo: 'Primera visita' }), {}, types).tipo).toBe('Seguimiento');
    expect(buildNextAppointment(c({ tipo: 'Primera visita' }), {}, ['Primera visita']).tipo).toBe('Primera visita');
  });
});

describe('overlapping', () => {
  const slot = { id: 'x', fecha: '2026-12-29', hora: '10:00', duracion: 45 };
  const at = (id, hora, extra = {}) => ({ id, fecha: '2026-12-29', hora, duracion: 45, estado: 'programada', ...extra });
  const ids = (list, events = []) => overlapping(list, events, slot).map(c => c.id);

  it('finds the appointments at the same time', () => {
    expect(ids([at('before', '09:15'), at('same', '10:00'), at('during', '10:30'), at('after', '10:45')])).toEqual(['same', 'during']);
  });
  it('does not count itself, the cancelled ones, no-shows or all-day ones', () => {
    expect(ids([at('x', '10:00'), at('c', '10:00', { estado: 'cancelada' }), at('n', '10:00', { estado: 'no_show' }), at('d', '10:00', { allDay: true })])).toEqual([]);
  });
  it('counts personal events, also from the day before', () => {
    expect(ids([], [{ id: 'p', fecha: '2026-12-28', hora: '22:00', duracion: 13 * 60 }, { id: 'q', fecha: '2026-12-29', hora: '10:00', duracion: 60, cancelled: true }])).toEqual(['p']);
  });
  it('is empty without a time', () => {
    expect(overlapping([at('a', '10:00')], [], { fecha: '2026-12-29', hora: '' })).toEqual([]);
  });
});
