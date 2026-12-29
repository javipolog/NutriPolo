/**
 * clientBrief.js — NutriPolo
 * What has to be in mind while writing a client's plan (pure): last weight,
 * energy needs and targets, what they like and dislike, and health data.
 * Allergies and intolerances are apart, always in sight (foodAlerts).
 */
import { calcularEnergia, energyMeasurement } from './energia.js';
import { GUSTOS_GROUPS, normalizeEntrevista } from './entrevista.js';

const text = (v) => [].concat(v ?? []).map(x => String(x).trim()).filter(Boolean).join(', ');

/** @param measurements the client's weigh-ins, oldest first (getClientMeasurements) */
export function clientBrief(client, measurements = []) {
  if (!client) return null;
  const weighIn = energyMeasurement(measurements);
  const energy = calcularEnergia(client, weighIn);
  const interview = normalizeEntrevista(client.entrevista);
  const tastes = (column) => GUSTOS_GROUPS
    .map(([group, label]) => ({ label, text: text(interview.gustos[group]?.[column]) }))
    .filter(g => g.text);
  const brief = {
    peso: Number(weighIn?.peso) || null,
    pesoFecha: Number(weighIn?.peso) ? weighIn.fecha : null,
    need: energy.need ? Math.round(energy.need) : null,
    objetivos: energy.columnas.slice(1).map(c => c.kcal).filter(Boolean),
    noGusta: tastes('no'),
    gusta: tastes('si'),
    salud: [
      ['client_pathologies', text(client.patologias)],
      ['client_medication', text(client.medicacion)],
      ['client_exercise', text(client.ejercicio)],
    ].filter(([, value]) => value).map(([label, value]) => ({ label, text: value })),
    restricciones: client.restriccionesDieteticas || [],
  };
  const empty = brief.peso == null && !brief.need && !brief.objetivos.length && !brief.noGusta.length
    && !brief.gusta.length && !brief.salud.length && !brief.restricciones.length;
  return empty ? null : brief;
}
