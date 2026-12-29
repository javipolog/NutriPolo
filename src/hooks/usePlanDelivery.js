import { useToast } from '../components/UI';
import useStore from '../stores/store';
import { useT } from '../i18n';

const isDraft = (id) => {
  const plan = useStore.getState().nutritionPlans.find(p => p.id === id);
  return !!plan && (plan.estado || 'borrador') === 'borrador';
};

/**
 * A plan becomes active when the patient gets it:
 *  - `deliver(id)`: it was sent. Activates a draft, with "Undo" in the toast.
 *  - `offer(id, message)`: it may have been (PDF saved, mail client opened).
 *    Shows the message and, for a draft, the button to activate it.
 *  - `activate(id)`: set active by hand, or just saved as active: the previous
 *    plan is closed as well.
 */
export function usePlanDelivery() {
  const toast = useToast();
  const t = useT();

  const notify = (id, before) => {
    if (!before) return;
    toast.success(Object.keys(before).some(k => k !== id) ? t.plan_activated_replaces : t.plan_activated, 8000, {
      label: t.undo_action, onClick: () => useStore.getState().setPlansEstado(before),
    });
  };
  const deliver = (id) => notify(id, useStore.getState().markPlanDelivered(id));
  const activate = (id) => notify(id, useStore.getState().activatePlan(id));

  const offer = (id, message) => {
    if (isDraft(id)) toast.success(message, 10000, { label: t.plan_mark_active, onClick: () => deliver(id) });
    else toast.success(message);
  };

  // For SendEmailModal's onSent
  const onEmailed = (id, { mode, manual }) => {
    if (mode !== 'plan') return;
    if (!manual) deliver(id);
    else if (isDraft(id)) offer(id, t.plan_still_draft);
  };

  return { activate, offer, onEmailed };
}
