import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import useStore, { formatDate } from '../../stores/store';
import { useT, useLocale } from '../../i18n';
import { DIET_RESTRICTIONS, optionLabel } from '../../clientOptions';
import { clientBrief } from '../../services/clientBrief';

const Item = ({ label, children }) => (
  <span className="min-w-0"><span className="text-sage-500">{label}:</span> <span className="text-sage-900">{children}</span></span>
);

/**
 * The client in one line inside the plan editors: weight, energy, diet and
 * dislikes. Unfolded, also likes and health data. Nothing when the record
 * has none of it.
 */
export const ClientBrief = ({ client, className = '' }) => {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const measurements = useStore(useShallow(s => (client ? s.getClientMeasurements(client.id) : [])));
  const brief = useMemo(() => clientBrief(client, measurements), [client, measurements]);
  if (!brief) return null;

  const num = (v) => v.toLocaleString(locale, { maximumFractionDigits: 1 });
  const dislikes = brief.noGusta.map(g => g.text).join(', ');
  const hasMore = brief.gusta.length > 0 || brief.salud.length > 0 || brief.noGusta.length > 0;

  return (
    <div className={`bg-white text-sm ${className}`}>
      <div className="flex items-start gap-3">
        <p className={`flex-1 min-w-0 flex gap-x-5 gap-y-0.5 tabular-nums ${open ? 'flex-wrap' : 'overflow-hidden whitespace-nowrap'}`}>
          {brief.peso != null && <Item label={t.measurement_weight}>{num(brief.peso)} ({formatDate(brief.pesoFecha)})</Item>}
          {brief.need && <Item label={t.brief_needs}>{num(brief.need)} kcal</Item>}
          {brief.objetivos.length > 0 && <Item label={t.en_target}>{brief.objetivos.map(num).join(' / ')} kcal</Item>}
          {brief.restricciones.length > 0 && (
            <Item label={t.client_diet_restrictions}>{brief.restricciones.map(r => optionLabel(DIET_RESTRICTIONS, t, r)).join(', ')}</Item>
          )}
          {!open && dislikes && (
            <span className="min-w-0 truncate" title={dislikes}><span className="text-sage-500">{t.brief_dislikes}:</span> <span className="text-sage-900">{dislikes}</span></span>
          )}
        </p>
        {hasMore && (
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-wellness-700 hover:underline"
          >
            {open ? t.brief_less : t.brief_more}
            {open ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 pt-2 border-t border-sage-100 grid sm:grid-cols-3 gap-x-6 gap-y-2 max-h-48 overflow-y-auto">
          {[[t.brief_dislikes, brief.noGusta], [t.brief_likes, brief.gusta], [t.client_health_profile, brief.salud]]
            .filter(([, items]) => items.length > 0)
            .map(([title, items]) => (
              <div key={title}>
                <p className="text-xs font-semibold text-sage-600">{title}</p>
                {items.map(i => <p key={i.label} className="text-xs text-sage-800"><span className="text-sage-500">{t[i.label]}:</span> {i.text}</p>)}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export default ClientBrief;
