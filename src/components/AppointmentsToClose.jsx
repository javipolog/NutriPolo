import React, { useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle } from 'lucide-react';
import { Button, Card, useToast, useConfirm } from './UI';
import useStore, { formatDateShort, todayISO } from '../stores/store';
import { appointmentsToClose } from '../services/dailyWork';
import { getReviewConfig } from '../services/reviewRequestService';
import { useNow } from '../hooks/useNow';
import { useT, plural } from '../i18n';
import { ConsultationModal } from './ConsultationModal';

const FIRST = 4;

/**
 * Past appointments still "programada" (Inicio): one click says whether the
 * patient came. The last visit, the follow-ups and what is left to bill
 * depend on it. `consultations`: the ones of visible calendars.
 */
export const AppointmentsToClose = ({ consultations }) => {
  const clients = useStore(s => s.clients);
  const config = useStore(s => s.config);
  const now = useNow(60000);
  const t = useT();
  const toast = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(null);

  const names = useMemo(() => new Map(clients.map(c => [c.id, c.nombre])), [clients]);
  const pending = useMemo(() => appointmentsToClose(consultations, config, new Date(now)), [consultations, config, now]);

  const close = (list, estado, message) => {
    const ids = list.map(c => c.id);
    useStore.getState().setConsultationsEstado(ids, estado);
    toast.success(message, 8000, {
      label: t.undo_action, onClick: () => useStore.getState().setConsultationsEstado(ids, 'programada'),
    });
  };

  const closeAll = async () => {
    const reviews = getReviewConfig(config);
    const ok = await confirm({
      title: t.close_all_title,
      message: [plural(t, 'close_all_message', pending.length), reviews.enabled && reviews.email.enabled && reviews.email.auto && t.close_all_reviews]
        .filter(Boolean).join('\n\n'),
      confirmText: t.close_all,
    });
    if (ok) close(pending, 'completada', plural(t, 'close_done_n', pending.length));
  };

  // The dialogs stay mounted when the last one is closed from them
  const visible = showAll ? pending : pending.slice(0, FIRST);
  const today = todayISO();

  return (
    <>
      {pending.length > 0 && (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="font-serif text-subheading text-sage-900 flex items-center gap-2">
                <CalendarCheck size={17} className="text-wellness-400" />
                {t.close_title}
              </h2>
              <p className="text-xs text-sage-500 mt-1">{t.close_desc}</p>
            </div>
            {pending.length > 1 && (
              <Button size="sm" variant="ghost" onClick={closeAll}>{plural(t, 'close_all_n', pending.length)}</Button>
            )}
          </div>
          <ul className="divide-y divide-sage-100">
            {visible.map(c => {
              const name = names.get(c.clienteId) || t.unknown_client;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
                  <button type="button" onClick={() => setEditing(c)} title={t.edit} className="flex-1 min-w-48 flex items-center gap-4 text-left rounded-button hover:bg-sage-50 -mx-2 px-2 py-1">
                    <span className="tabular-nums text-sm text-sage-700 w-36 shrink-0 whitespace-nowrap">
                      {c.fecha === today ? t.today : formatDateShort(c.fecha)}{c.allDay || !c.hora ? '' : ` · ${c.hora}`}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-sage-900 truncate">{name}</span>
                      <span className="block text-xs text-sage-500 truncate">{c.tipo || t.consultation_default}</span>
                    </span>
                  </button>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" variant="secondary" icon={CheckCircle} aria-label={`${t.status_completed}: ${name}`}
                      onClick={() => close([c], 'completada', t.close_done.replace('{name}', name))}>
                      {t.status_completed}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`${t.close_no_show}: ${name}`}
                      onClick={() => close([c], 'no_show', t.close_no_show_done.replace('{name}', name))}>
                      {t.close_no_show}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {pending.length > FIRST && (
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setShowAll(v => !v)}>
              {showAll ? t.show_less : t.close_show_all.replace('{n}', pending.length)}
            </Button>
          )}
        </Card>
      )}
      {editing && <ConsultationModal consultation={editing} onClose={() => setEditing(null)} />}
      {ConfirmDialog}
    </>
  );
};
