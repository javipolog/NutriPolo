/**
 * dailyWork.js — NutriPolo
 * Appointments of the day to day (pure): the ones that already took place and
 * still say "programada", and the next one booked from a consultation.
 */
import { consultationEnd } from './reviewRequestService.js';
import { foldText } from './search.js';

/** Whether an appointment is over at `now` (Date). An all-day one, the day after. */
export function hasEnded(consultation, config, now = new Date()) {
  if (consultation?.allDay || !consultation?.hora) {
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return !!consultation?.fecha && consultation.fecha < day;
  }
  const end = consultationEnd(consultation, config);
  return !!end && end <= now;
}

/**
 * Past appointments still "programada", most recent first. The last visit,
 * the follow-ups and what is left to bill only count completed ones. Those
 * without a patient are left out: they are reviewed in Pacientes por revisar.
 */
export function appointmentsToClose(consultations, config, now = new Date()) {
  return (consultations || [])
    .filter(c => c.estado === 'programada' && c.clienteId && hasEnded(c, config, now))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.hora || '').localeCompare(a.hora || ''));
}

/** The first scheduled appointment of a client after `consultation`, or null. */
export function nextAppointment(consultations, consultation) {
  const { id, clienteId, fecha } = consultation;
  if (!clienteId || !fecha) return null;
  const slot = (c) => `${c.fecha}T${c.hora || ''}`;
  return (consultations || [])
    .filter(c => c.clienteId === clienteId && c.id !== id && c.estado === 'programada' && slot(c) > slot(consultation))
    .sort((a, b) => slot(a).localeCompare(slot(b)))[0] || null;
}

/**
 * The appointment booked from a consultation: same client, place and length.
 * After a first visit it is a follow-up, when Settings has that type.
 */
export function buildNextAppointment(consultation, { fecha, hora }, types = []) {
  const followUp = types.find(x => /^(segui|follow)/.test(foldText(x)));
  return {
    clienteId: consultation.clienteId,
    fecha,
    hora,
    duracion: consultation.duracion,
    locationId: consultation.locationId,
    tipo: /^(primera|first)/.test(foldText(consultation.tipo)) && followUp ? followUp : consultation.tipo,
    estado: 'programada',
    notasPrivadas: '',
    notasCliente: '',
  };
}
