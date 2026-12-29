import React, { useState, useMemo } from 'react';
import { clientMatcher } from '../services/search';
import { Users, Plus, Edit2, Trash2, Search, MessageCircle, ChevronRight, Phone } from 'lucide-react';
import { Button, Input, EmptyState, ListFocusBar, ShowMore, useToast, useConfirm } from './UI';
import { useShowMore } from '../hooks/useShowMore';
import { CLIENT_ORDERS, sortClients } from '../services/clientList';
import useStore, { formatDate, lastVisitByClient } from '../stores/store';
import { openWhatsAppChat } from '../services/reminderService';
import { useT, plural } from '../i18n';
import { GOALS, optionLabel } from '../clientOptions';
import { ClientModal } from './ClientModal';
import { ClientDetailView } from './ClientDetailView';
import { deleteClientDocumentsDir } from '../services/documentService';
import { PatientSuggestionsSection } from './PatientSuggestionsInbox';


export const ClientsView = () => {
  const clients = useStore(s => s.clients);
  const deleteClient = useStore(s => s.deleteClient);
  const selectedClientId = useStore(s => s.selectedClientId);
  const setSelectedClientId = useStore(s => s.setSelectedClientId);
  const clientSearch = useStore(s => s.clientSearch);
  const setClientSearch = useStore(s => s.setClientSearch);
  const clientFilters = useStore(s => s.clientFilters);
  const setClientFilters = useStore(s => s.setClientFilters);
  const config = useStore(s => s.config);
  const consultations = useStore(s => s.consultations);
  const measurements = useStore(s => s.measurements);
  const lastVisit = useMemo(() => lastVisitByClient({ consultations, measurements }), [consultations, measurements]);
  const pendingSuggestions = useStore(s =>
    (s.patientSuggestions || []).filter(sg => sg.status === 'pending' || sg.status === 'pending-confirm').length
  );

  const t = useT();
  const toast = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [showModal, setShowModal] = useState(false);
  const [editClient, setEditClient] = useState(null);

  // Opened from the "sin seguimiento" alert: only those
  const followUpsOnly = useStore(s => s.viewFocus?.list === 'followups');
  const clearViewFocus = useStore(s => s.clearViewFocus);
  const followUps = useMemo(
    () => (followUpsOnly ? new Set(useStore.getState().getPendingFollowUps(30).map(c => c.id)) : null),
    [followUpsOnly, clients, consultations, measurements]
  );

  const filtered = useMemo(() => {
    const matches = clientMatcher(clientSearch);
    return sortClients(clients.filter(c => {
      if (followUps && !followUps.has(c.id)) return false;
      if (!matches(c)) return false;
      if (clientFilters.estado !== 'all' && c.estado !== clientFilters.estado) return false;
      if (clientFilters.objetivo !== 'all' && !(c.objetivos || []).includes(clientFilters.objetivo)) return false;
      return true;
    }), clientFilters.orden, lastVisit);
  }, [clients, clientSearch, clientFilters, followUps, lastVisit]);
  const { visible, remaining, showMore } = useShowMore(filtered, { resetKey: JSON.stringify([clientSearch, clientFilters, followUpsOnly]) });

  // If a client is selected, show detail view
  if (selectedClientId) {
    return <ClientDetailView clientId={selectedClientId} onBack={() => setSelectedClientId(null)} />;
  }

  const handleDelete = async (client) => {
    const ok = await confirm({ message: t.client_confirm_delete.replace('{name}', client.nombre), danger: true, confirmText: t.delete });
    if (!ok) return;
    // Its PDFs are deleted from disk for good: "Undo" would bring back the
    // record without them, so it is only offered to a client without documents
    const hadDocuments = (useStore.getState().clientDocuments || []).some(d => d.clienteId === client.id);
    deleteClientDocumentsDir(client.id).catch(() => { /* Best-effort cleanup */ });
    deleteClient(client.id);
    toast.success(t.client_deleted, 8000, hadDocuments ? undefined
      : { label: t.undo_action, onClick: () => useStore.getState().undoDeletion('delete_client', client.id) });
  };

  const openWhatsApp = async (client) => {
    const result = await openWhatsAppChat(client, config);
    if (!result.success) toast.error(t.no_phone_number);
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Suggested new clients from external calendars — only when there is
          something to review, so the empty state does not push the list down */}
      {pendingSuggestions > 0 && <PatientSuggestionsSection />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-title text-sage-900">{t.clients_title}</h1>
        <Button
          variant="primary"
          onClick={() => { setEditClient(null); setShowModal(true); }}
          icon={Plus}
        >
          {t.new_client}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        {/* The icon goes through Input so the text is padded past it */}
        <Input
          icon={Search}
          value={clientSearch}
          onChange={e => setClientSearch(e.target.value)}
          placeholder={t.search_clients}
          aria-label={t.search_clients}
          className="flex-1 min-w-48"
        />
        <select
          value={clientFilters.estado}
          onChange={e => setClientFilters({ estado: e.target.value })}
          className="px-3 py-2 text-sm bg-white border border-sage-300 rounded-button text-sage-700 focus:outline-none focus:border-wellness-400"
        >
          <option value="all">{t.all_statuses}</option>
          <option value="activo">{t.client_status_active}</option>
          <option value="inactivo">{t.client_status_inactive}</option>
          <option value="alta">{t.client_status_alta}</option>
        </select>
        <select
          value={clientFilters.objetivo}
          onChange={e => setClientFilters({ objetivo: e.target.value })}
          className="px-3 py-2 text-sm bg-white border border-sage-300 rounded-button text-sage-700 focus:outline-none focus:border-wellness-400"
        >
          <option value="all">{t.clients_all_goals}</option>
          {GOALS.map(([k, key]) => (
            <option key={k} value={k}>{t[key]}</option>
          ))}
        </select>
        <select
          value={clientFilters.orden || 'nombre'}
          onChange={e => setClientFilters({ orden: e.target.value })}
          aria-label={t.clients_order}
          className="px-3 py-2 text-sm bg-white border border-sage-300 rounded-button text-sage-700 focus:outline-none focus:border-wellness-400"
        >
          {CLIENT_ORDERS.map(o => <option key={o} value={o}>{t[`clients_order_${o}`]}</option>)}
        </select>
      </div>

      {followUpsOnly && <ListFocusBar text={t.pending_followups_desc} onClear={clearViewFocus} />}

      {/* Results count */}
      <p className="text-xs text-sage-500">{plural(t, 'clients_count', filtered.length)}</p>

      {/* Client list */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={clients.length === 0 ? t.no_clients : t.no_results}
          action={clients.length === 0 ? { label: t.new_client, onClick: () => setShowModal(true) } : null}
        />
      ) : (
        <div className="grid gap-2">
          {visible.map(client => (
            <div
              key={client.id}
              className="bg-white border border-sage-200 rounded-soft shadow-card hover:shadow-card-hover transition-shadow px-4 py-2 flex items-center gap-3"
            >
              {/* Avatar */}
              <div className="w-9 h-9 rounded-full bg-wellness-100 flex items-center justify-center shrink-0 text-wellness-600 font-semibold text-sm">
                {(client.nombre || '?').charAt(0).toUpperCase()}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 cursor-pointer flex items-center gap-4" onClick={() => setSelectedClientId(client.id)}>
                <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sage-900 truncate">{client.nombre}</p>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-badge font-medium ${
                    client.estado === 'activo'   ? 'bg-success-light text-success' :
                    client.estado === 'alta'     ? 'bg-warning-light text-warning' :
                    'bg-sage-100 text-sage-500'
                  }`}>
                    {t[`client_status_${client.estado}`] || client.estado}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-sage-500">
                  {client.telefono && <span className="flex items-center gap-1"><Phone size={10} />{client.telefono}</span>}
                  {lastVisit.has(client.id)
                    ? <span>{t.client_last_visit}: {formatDate(lastVisit.get(client.id))}</span>
                    : <span className="text-warning">{t.client_no_visits}</span>}
                </div>
                </div>
                {(client.objetivos || []).length > 0 && (
                  <div className="hidden lg:flex flex-wrap justify-end gap-1 max-w-xs">
                    {client.objetivos.slice(0, 3).map(o => (
                      <span key={o} className="text-[11px] px-1.5 py-0.5 bg-wellness-50 text-wellness-600 rounded-badge">
                        {optionLabel(GOALS, t, o)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => openWhatsApp(client)}
                  title={t.whatsapp_open}
                  aria-label={`${t.whatsapp_open}: ${client.nombre}`}
                  className="p-2 rounded-button text-sage-400 hover:text-success hover:bg-success-light transition-colors"
                >
                  <MessageCircle size={15} />
                </button>
                <button
                  onClick={() => { setEditClient(client); setShowModal(true); }}
                  title={t.edit}
                  aria-label={`${t.edit}: ${client.nombre}`}
                  className="p-2 rounded-button text-sage-400 hover:text-sage-700 hover:bg-sage-100 transition-colors"
                >
                  <Edit2 size={15} />
                </button>
                <button
                  onClick={() => handleDelete(client)}
                  title={t.delete}
                  aria-label={`${t.delete}: ${client.nombre}`}
                  className="p-2 rounded-button text-sage-400 hover:text-danger hover:bg-danger-light transition-colors"
                >
                  <Trash2 size={15} />
                </button>
                <button
                  onClick={() => setSelectedClientId(client.id)}
                  title={t.client_profile}
                  aria-label={`${t.client_profile}: ${client.nombre}`}
                  className="p-2 rounded-button text-sage-400 hover:text-wellness-500 hover:bg-wellness-50 transition-colors"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          ))}
          <ShowMore remaining={remaining} onClick={showMore} />
        </div>
      )}

      {showModal && (
        <ClientModal
          client={editClient}
          onClose={() => { setShowModal(false); setEditClient(null); }}
        />
      )}
      {ConfirmDialog}
    </div>
  );
};

export default ClientsView;
