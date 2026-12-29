import React, { useMemo, useState } from 'react';
import { CheckCircle2, Receipt } from 'lucide-react';
import { Button, EmptyState } from './UI';
import useStore, { formatDateShort } from '../stores/store';
import { useT, plural } from '../i18n';
import { InvoiceModal } from './InvoiceModal';

/**
 * Completed consultations not billed yet, by client (`groups`, see
 * unbilledByClient). "Facturar" opens an invoice with their lines in it.
 */
export const UnbilledConsultations = ({ groups }) => {
  const clients = useStore(s => s.clients);
  const t = useT();
  const [billing, setBilling] = useState(null);   // a group
  const byId = useMemo(() => new Map(clients.map(c => [c.id, c])), [clients]);

  return (
    <>
      {groups.length === 0 ? (
        <EmptyState icon={CheckCircle2} title={t.unbilled_none} />
      ) : (
        <ul className="bg-white border border-sage-200 rounded-soft shadow-card divide-y divide-sage-100">
          {groups.map(g => {
            const name = byId.get(g.clienteId)?.nombre || t.unknown_client;
            return (
              <li key={g.clienteId} className="flex items-center gap-4 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-sage-900 truncate">{name}</p>
                  <p className="text-xs text-sage-500 mt-0.5">
                    {plural(t, 'unbilled_count', g.consultations.length)}
                    {': '}
                    {g.consultations.slice(0, 4).map(c => `${c.tipo || t.consultation_default} (${formatDateShort(c.fecha)})`).join(', ')}
                    {g.consultations.length > 4 && '…'}
                  </p>
                </div>
                <Button size="sm" variant="secondary" icon={Receipt} aria-label={`${t.unbilled_bill}: ${name}`} onClick={() => setBilling(g)}>
                  {t.unbilled_bill}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {billing && (
        <InvoiceModal
          defaultClientId={billing.clienteId}
          defaultConsultations={billing.consultations}
          onClose={() => setBilling(null)}
        />
      )}
    </>
  );
};
