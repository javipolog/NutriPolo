import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { clientMatcher, matchesText, foldRange } from '../services/search';
import { Search, Home, Calendar, Users, ClipboardList, Apple, BookOpen, Receipt, Package, Settings, ArrowRight, Leaf, X, RefreshCw, Inbox } from 'lucide-react';
import useStore, { formatCurrency, formatDateShort } from '../stores/store';
import { googleCalendar, formatSyncStats, formatSyncErrors, shortGcalError } from '../services/googleCalendarService';
import { useT, plural } from '../i18n';
import { useToast } from './UI';
import { invoiceClientName } from '../services/invoicing';
import { PLAN_STATUS_LABEL } from '../services/planStatus';

const highlight = (value, query) => {
  const text = value == null ? '' : String(value);
  if (!query) return text;
  const range = foldRange(text, query);
  if (!range) return text;
  return (
    <>
      {text.slice(0, range[0])}
      <mark className="bg-wellness-100 text-wellness-600 rounded">{text.slice(...range)}</mark>
      {text.slice(range[1])}
    </>
  );
};

export const CommandPalette = ({ open, onClose }) => {
  const clients = useStore(s => s.clients);
  const consultations = useStore(s => s.consultations);
  const nutritionPlans = useStore(s => s.nutritionPlans);
  const invoices = useStore(s => s.invoices);
  const patientSuggestions = useStore(s => s.patientSuggestions);
  const config = useStore(s => s.config);
  const setCurrentView = useStore(s => s.setCurrentView);
  const openView = useStore(s => s.openView);
  const setPlansSection = useStore(s => s.setPlansSection);
  const setSelectedClientId = useStore(s => s.setSelectedClientId);

  const [syncing, setSyncing] = useState(false);
  const t = useT();
  const toast = useToast();
  const handleSyncCalendars = useCallback(async () => {
    if (!config.googleCalendar?.connected || syncing) return;
    setSyncing(true);
    try {
      const stats = await googleCalendar.syncAll();
      toast.success(formatSyncStats(stats, t));
      if (stats.errors > 0) toast.error(formatSyncErrors(stats, t));
    } catch (e) {
      toast.error(t.gcal_sync_error_detail.replace('{error}', shortGcalError(e)));
    } finally {
      setSyncing(false);
    }
  }, [config.googleCalendar?.connected, syncing, toast, t]);

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const inboxDescription = useMemo(() => {
    const confirm = patientSuggestions.filter(sg => sg.status === 'pending-confirm').length;
    const review  = patientSuggestions.filter(sg => sg.status === 'pending').length;
    if (confirm > 0 && review > 0) return t.cmd_inbox_both.replace('{confirm}', confirm).replace('{review}', review);
    if (confirm > 0) return plural(t, 'cmd_inbox_confirm', confirm);
    if (review > 0)  return plural(t, 'cmd_inbox_review', review);
    return t.cmd_inbox_default;
  }, [patientSuggestions, t]);

  const SECTIONS = useMemo(() => [
    { id: 'dashboard', label: t.nav_dashboard, icon: Home,          description: t.cmd_desc_dashboard },
    { id: 'agenda',    label: t.nav_agenda,    icon: Calendar,      description: t.cmd_desc_agenda },
    { id: 'clients',   label: t.nav_clients,   icon: Users,         description: t.cmd_desc_clients },
    { id: 'inbox',     label: t.inbox_title, icon: Inbox,    description: inboxDescription },
    { id: 'plans',     label: t.nav_plans,     icon: ClipboardList, description: t.cmd_desc_plans,   plansSection: 'plans' },
    { id: 'foods',     label: t.plans_tab_foods,   icon: Apple,    description: t.cmd_desc_foods,   view: 'plans', plansSection: 'foods' },
    { id: 'recipes',   label: t.plans_tab_recipes, icon: BookOpen, description: t.cmd_desc_recipes, view: 'plans', plansSection: 'recipes' },
    { id: 'invoices',  label: t.nav_invoices,  icon: Receipt,       description: t.cmd_desc_invoices },
    { id: 'services',  label: t.nav_services,  icon: Package,       description: t.cmd_desc_services },
    { id: 'settings',  label: t.nav_settings,  icon: Settings,      description: t.cmd_desc_settings },
    ...(config.googleCalendar?.connected
      ? [{ id: '__sync__', label: t.cmd_sync, icon: RefreshCw, description: t.cmd_sync_desc, action: 'sync' }]
      : []),
  ], [t, config.googleCalendar?.connected, inboxDescription]);

  // Before painting: what is typed right after Ctrl+K must not be lost
  useLayoutEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      inputRef.current?.focus();
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim();
    const matches = matchesText(q);
    const newestFirst = (a, b) => (b.fecha || b.fechaInicio || '').localeCompare(a.fecha || a.fechaInicio || '');
    const items = [];

    const matchedSections = SECTIONS.filter(s => matches(s.label, s.description));
    if (matchedSections.length > 0) {
      items.push({ type: 'group', label: t.cmd_group_sections });
      matchedSections.forEach(s => items.push({ type: 'section', ...s }));
    }

    if (q.length >= 2) {
      const matchesClient = clientMatcher(q);
      const matchedClients = clients.filter(matchesClient).slice(0, 5);
      if (matchedClients.length > 0) {
        items.push({ type: 'group', label: t.nav_clients });
        matchedClients.forEach(c => items.push({
          type: 'client', id: c.id, label: c.nombre,
          description: [c.email, c.telefono].filter(Boolean).join(' · '),
          data: c,
        }));
      }

      const clientsById = new Map(clients.map(x => [x.id, x]));
      const matchedConsultations = consultations
        .filter(c => matches(clientsById.get(c.clienteId)?.nombre, c.fecha))
        .sort(newestFirst)
        .slice(0, 3);
      if (matchedConsultations.length > 0) {
        items.push({ type: 'group', label: t.tab_consultations });
        matchedConsultations.forEach(c => {
          const client = clientsById.get(c.clienteId);
          items.push({
            type: 'consultation', id: c.id,
            label: client?.nombre || t.calendar_no_client,
            description: `${formatDateShort(c.fecha)} · ${c.tipo || t.consultation_default} · ${t[`status_${c.estado}`] || c.estado}`,
            data: c,
          });
        });
      }

      const matchedPlans = nutritionPlans
        .filter(p => matches(p.nombre, clientsById.get(p.clienteId)?.nombre))
        .sort(newestFirst)
        .slice(0, 3);
      if (matchedPlans.length > 0) {
        items.push({ type: 'group', label: t.cmd_desc_plans });
        matchedPlans.forEach(p => {
          const client = clientsById.get(p.clienteId);
          items.push({
            type: 'plan', id: p.id, label: p.nombre,
            description: [client?.nombre, t[PLAN_STATUS_LABEL[p.estado]]].filter(Boolean).join(' · '),
            data: p,
          });
        });
      }

      const matchedInvoices = invoices
        .filter(i => matches(i.numero, invoiceClientName(i, clients)))
        .sort(newestFirst)
        .slice(0, 3);
      if (matchedInvoices.length > 0) {
        items.push({ type: 'group', label: t.cmd_group_invoices });
        matchedInvoices.forEach(i => {
          items.push({
            type: 'invoice', id: i.id, label: i.numero || t.invoice_status_draft,
            description: [invoiceClientName(i, clients), formatDateShort(i.fecha)].filter(Boolean).join(' · '),
            meta: formatCurrency(i.total || i.importe),
            data: i,
          });
        });
      }
    }

    return items;
  }, [query, clients, consultations, nutritionPlans, invoices, SECTIONS, t]);

  const selectableItems = results.filter(r => r.type !== 'group');

  const handleSelect = (item) => {
    if (item.type === 'section') {
      if (item.action === 'sync') {
        handleSyncCalendars();
        onClose();
        return;
      }
      if (item.plansSection) setPlansSection(item.plansSection);
      setCurrentView(item.view || item.id);
    } else if (item.type === 'client') {
      setSelectedClientId(item.id);
      setCurrentView('clients');
    } else if (item.type === 'consultation') {
      openView('agenda', { open: item.id });
    } else if (item.type === 'plan') {
      openView('plans', { open: item.id });
    } else if (item.type === 'invoice') {
      openView('invoices', { open: item.id });
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') { onClose(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, selectableItems.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (selectableItems[activeIdx]) handleSelect(selectableItems[activeIdx]); }
  };

  useEffect(() => {
    const el = listRef.current?.querySelector('[data-active="true"]');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  if (!open) return null;

  let selectableCount = 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center pt-[15vh] bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-sage-300 rounded-soft shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-sage-300">
          <Search size={18} className="text-sage-600 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setActiveIdx(0); }}
            placeholder={t.cmd_placeholder}
            className="flex-1 bg-transparent text-sage-900 placeholder-sage-500 outline-none text-sm"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label={t.clear_search} title={t.clear_search} className="text-sage-500 hover:text-sage-700">
              <X size={16} />
            </button>
          )}
          <kbd className="text-[11px] px-1.5 py-0.5 bg-sage-100 text-sage-500 rounded border border-sage-300">ESC</kbd>
        </div>

        <div ref={listRef} className="max-h-80 overflow-y-auto py-2">
          {results.length === 0 ? (
            <p className="text-center text-sage-500 text-sm py-8">{t.no_results}</p>
          ) : (
            results.map((item, i) => {
              if (item.type === 'group') {
                return (
                  <div key={`group-${i}`} className="px-4 py-1.5 mt-1">
                    <p className="text-[11px] font-semibold text-sage-500 uppercase tracking-wider">{item.label}</p>
                  </div>
                );
              }
              const myIdx = selectableCount++;
              const isActive = myIdx === activeIdx;
              const Icon = item.icon || (item.type === 'client' ? Users : item.type === 'invoice' ? Receipt : item.type === 'plan' ? ClipboardList : Leaf);
              return (
                <button
                  key={`${item.type}-${item.id || i}`}
                  data-active={isActive}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setActiveIdx(myIdx)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    isActive ? 'bg-wellness-50 text-wellness-500' : 'text-sage-700 hover:bg-sage-100'
                  }`}
                >
                  <div className={`p-1.5 rounded-button ${isActive ? 'bg-wellness-400/30' : 'bg-sage-100'}`}>
                    <Icon size={14} className={isActive ? 'text-wellness-400' : 'text-sage-600'} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{highlight(item.label, query)}</p>
                    {item.description && <p className="text-xs text-sage-500 truncate">{item.description}</p>}
                  </div>
                  {item.meta && <span className="text-xs tabular-nums text-sage-600 shrink-0">{item.meta}</span>}
                  {isActive && <ArrowRight size={14} className="text-wellness-400 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-sage-300 flex items-center gap-4 text-[11px] text-sage-400">
          <span><kbd className="bg-sage-100 px-1 rounded">↑↓</kbd> {t.cmd_navigate}</span>
          <span><kbd className="bg-sage-100 px-1 rounded">↵</kbd> {t.select_option}</span>
          <span><kbd className="bg-sage-100 px-1 rounded">ESC</kbd> {t.close}</span>
        </div>
      </div>
    </div>
  );
};
