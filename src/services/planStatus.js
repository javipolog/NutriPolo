/**
 * planStatus.js — NutriPolo
 * Status of the plans, old and new format (pure). A plan is born "borrador"
 * and becomes "activo" when the patient gets it.
 */

/** Translation key of each status. */
export const PLAN_STATUS_LABEL = {
  borrador: 'plan_status_draft',
  activo: 'plan_status_active',
  completado: 'plan_status_completed',
  archivado: 'plan_status_archived',
};

/** In force: active and not past its end date. */
export const isPlanInForce = (plan, today) => plan?.estado === 'activo' && !(plan.fechaFin && plan.fechaFin < today);

const kind = (plan) => plan.tipo || 'general';

/**
 * Status changes when a plan is delivered: `{ [planId]: estado }`, null when
 * there is nothing to do (only drafts are activated). The client's previous
 * active plan of the same kind (general / sport) is over: it is "completado".
 */
export function deliverPlan(plans, planId) {
  const plan = (plans || []).find(p => p.id === planId);
  if (!plan || (plan.estado || 'borrador') !== 'borrador') return null;
  const changes = { [planId]: 'activo' };
  if (plan.clienteId) {
    for (const p of plans) {
      if (p.id !== planId && p.clienteId === plan.clienteId && p.estado === 'activo' && kind(p) === kind(plan)) {
        changes[p.id] = 'completado';
      }
    }
  }
  return changes;
}
