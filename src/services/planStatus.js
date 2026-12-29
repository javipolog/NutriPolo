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
 * Status changes to have `planId` active: `{ [planId]: estado }`, null when
 * there is nothing to do. The client's previous active plan of the same kind
 * (general / sport) is over: it is "completado".
 */
export function activatePlan(plans, planId) {
  const plan = (plans || []).find(p => p.id === planId);
  if (!plan) return null;
  const changes = plan.estado === 'activo' ? {} : { [planId]: 'activo' };
  if (plan.clienteId) {
    for (const p of plans) {
      if (p.id !== planId && p.clienteId === plan.clienteId && p.estado === 'activo' && kind(p) === kind(plan)) {
        changes[p.id] = 'completado';
      }
    }
  }
  return Object.keys(changes).length ? changes : null;
}

/** The same when a plan is delivered: only a draft is activated by it. */
export function deliverPlan(plans, planId) {
  const plan = (plans || []).find(p => p.id === planId);
  return plan && (plan.estado || 'borrador') === 'borrador' ? activatePlan(plans, planId) : null;
}
