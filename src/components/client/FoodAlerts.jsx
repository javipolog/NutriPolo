import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useT } from '../../i18n';
import { foodAlerts } from '../../services/entrevista';

/**
 * Allergies and intolerances of a client, always in sight where food is
 * decided (plan editors) and in the header of the client's record. Nothing
 * is shown when none are written down.
 */
export const FoodAlerts = ({ client, className = '' }) => {
  const t = useT();
  const { alergias, intolerancias } = foodAlerts(client);
  if (!alergias.length && !intolerancias.length) return null;
  return (
    <div role="note" className={`flex items-start gap-2 bg-danger-light text-sm text-sage-900 ${className}`}>
      <AlertTriangle size={15} className="text-danger shrink-0 mt-0.5" aria-hidden="true" />
      <p className="flex flex-wrap gap-x-4 gap-y-0.5 min-w-0">
        {alergias.length > 0 && (
          <span><strong className="font-semibold text-danger">{t.client_allergies}:</strong> {alergias.join(', ')}</span>
        )}
        {intolerancias.length > 0 && (
          <span><strong className="font-semibold text-danger">{t.client_intolerances}:</strong> {intolerancias.join(', ')}</span>
        )}
      </p>
    </div>
  );
};

export default FoodAlerts;
