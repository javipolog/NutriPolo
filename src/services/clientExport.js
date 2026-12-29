/**
 * clientExport.js — NutriPolo
 * Everything the app keeps about one client, for when they ask for their data
 * (GDPR access and portability). Pure: the caller writes the file.
 *
 * Left out, and said so in the file: the nutritionist's private notes (of the
 * client, each appointment and each plan, where they are `observaciones`) and the
 * bookkeeping of the app (sync with Google, reminders). The PDFs are listed
 * by name only.
 */
const SYNC_KEYS = new Set([
  'googleEventId', 'sourceCalendarId', 'googleSummary', 'lastSyncedAt', 'remoteUpdated', 'localUpdatedAt',
  'syncPending', 'syncError', 'syncErrorFor', 'syncAttempts', 'syncConflict', 'conflictShadow',
  'detachedFromGoogle', 'remoteDeleted', 'remoteKept', 'restoreRemote', 'reminders', 'reviewRequest',
  'matchStatus', 'matchedBy', 'matchedVia', 'matchedAt', 'matchedByAt', 'matchScore', 'suggestedFromId', 'suggestedClienteId',
]);

const without = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => v !== undefined && !keys.has(k)));

export function clientExport(state, clientId, now = new Date()) {
  const client = (state.clients || []).find(c => c.id === clientId);
  if (!client) return null;
  const own = (list) => (list || []).filter(x => x.clienteId === clientId);
  return {
    formato: 'nutripolo-paciente',
    generado: now.toISOString(),
    responsable: state.config?.nombre || '',
    noIncluido: 'Notas privadas de la profesional. Los documentos PDF figuran solo por su nombre.',
    paciente: without(client, new Set(['notas'])),
    mediciones: own(state.measurements),
    consultas: own(state.consultations).map(c => without(c, new Set([...SYNC_KEYS, 'notasPrivadas']))),
    planes: own(state.nutritionPlans).map(p => without(p, new Set(['observaciones']))),
    facturas: own(state.invoices),
    documentos: own(state.clientDocuments).map(d => ({ nombre: d.nombre, archivo: d.fileName, tipo: d.tipo, fecha: d.fechaDocumento })),
  };
}

/** "datos-lucia-ferrer.json" */
export const clientExportFileName = (client) => `datos-${
  (client?.nombre || 'paciente').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}.json`;
