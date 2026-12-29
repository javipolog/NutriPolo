/**
 * clientList.js — NutriPolo
 * Order of the Clients list (pure).
 */
export const CLIENT_ORDERS = ['nombre', 'visita', 'sinVisita', 'alta'];

const byName = (a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' });

/**
 * Sorted copy of `clients`: by name, latest visit first, longest without a
 * visit first (never seen at the top) or newest client first. Ties by name.
 * `lastVisit`: Map clientId → date (lastVisitByClient).
 */
export function sortClients(clients, order, lastVisit = new Map()) {
  const visit = (c) => lastVisit.get(c.id) || '';
  const compare = {
    visita: (a, b) => visit(b).localeCompare(visit(a)),
    sinVisita: (a, b) => visit(a).localeCompare(visit(b)),
    alta: (a, b) => (b.fechaAlta || '').localeCompare(a.fechaAlta || ''),
  }[order];
  return [...clients].sort((a, b) => (compare ? compare(a, b) : 0) || byName(a, b));
}
