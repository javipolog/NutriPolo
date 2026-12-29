import React, { useState, useMemo, useDeferredValue } from 'react';
import { Plus, Trash2, Edit2, Receipt, Search, FileDown, Mail, FileSpreadsheet } from 'lucide-react';
import { Button, EmptyState, SegmentedControl, ShowMore, StatusBadge, useToast, useConfirm } from './UI';
import useStore, { formatCurrency, formatDate, canDeleteInvoice, errMsg, filterVisibleConsultations } from '../stores/store';
import { useT, plural } from '../i18n';
import { InvoiceModal, downloadInvoicePdf } from './InvoiceModal';
import { SendEmailModal } from './SendEmailModal';
import { UnbilledConsultations } from './UnbilledConsultations';
import { useOpenFocused } from '../hooks/useOpenFocused';
import { useShowMore } from '../hooks/useShowMore';
import { foldText } from '../services/search';
import {
  isIssued, isCorrective, invoiceClientName, issuedInPeriod, periodTotals, incomeBookCsv, quarterOf, countsInTotals, invoiceStatus, outstanding, unbilledByClient,
} from '../services/invoicing';
import { save } from '@tauri-apps/api/dialog';
import { writeTextFile } from '@tauri-apps/api/fs';

const QUARTERS = [1, 2, 3, 4];

export const Invoices = () => {
  const invoices = useStore(s => s.invoices);
  const clients = useStore(s => s.clients);
  const locations = useStore(s => s.config?.locations) || [];
  const deleteInvoice = useStore(s => s.deleteInvoice);
  const t = useT();
  const toast = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [showModal, setShowModal] = useState(false);
  const [editInvoice, setEditInvoice] = useState(null);
  const [emailing, setEmailing] = useState(null);   // { invoice, client, pdfBytes }
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState(() => String(new Date().getFullYear()));
  const [filterQuarter, setFilterQuarter] = useState(0);
  const [filterEstado, setFilterEstado] = useState('all');

  // Completed consultations still to bill (tab, and the alert in Inicio)
  const allConsultations = useStore(s => s.consultations);
  const googleConfig = useStore(s => s.config?.googleCalendar);
  const showUnbilled = useStore(s => s.viewFocus?.list === 'unbilled');
  const openView = useStore(s => s.openView);
  const clearViewFocus = useStore(s => s.clearViewFocus);
  const unbilled = useMemo(
    () => unbilledByClient(filterVisibleConsultations(allConsultations, googleConfig), invoices),
    [allConsultations, googleConfig, invoices]
  );
  const unbilledCount = unbilled.reduce((n, g) => n + g.consultations.length, 0);
  useOpenFocused(invoices, inv => { setEditInvoice(inv); setShowModal(true); });

  const years = useMemo(() => {
    const ys = new Set(invoices.map(i => i.fecha?.slice(0, 4)).filter(Boolean));
    ys.add(String(new Date().getFullYear()));
    return [...ys].sort().reverse();
  }, [invoices]);

  // Text to search in, prepared once: typing must not go through every client again
  const searchText = useMemo(() => new Map(invoices.map(inv => [inv.id, foldText(
    [inv.numero, invoiceClientName(inv, clients), inv.concepto, ...(inv.items || []).map(i => i.descripcion)].join('\n')
  )])), [invoices, clients]);
  const query = useDeferredValue(search);

  const filtered = useMemo(() => {
    const q = foldText(query);
    return invoices.filter(inv => {
      if (filterYear !== 'all' && inv.fecha?.slice(0, 4) !== filterYear) return false;
      if (filterYear !== 'all' && filterQuarter && quarterOf(inv.fecha) !== filterQuarter) return false;
      if (filterEstado !== 'all' && invoiceStatus(inv) !== filterEstado) return false;
      return !q || searchText.get(inv.id).includes(q);
    }).sort((a, b) => {
      // Drafts first, then by number (newest first)
      if (isIssued(a) !== isIssued(b)) return isIssued(a) ? 1 : -1;
      return (b.numero || '').localeCompare(a.numero || '', undefined, { numeric: true });
    });
  }, [invoices, searchText, query, filterYear, filterQuarter, filterEstado]);
  const { visible, remaining, showMore } = useShowMore(filtered, { resetKey: [query, filterYear, filterQuarter, filterEstado].join('|') });

  // Figures of the period: issued invoices only (drafts are not income yet)
  const totals = useMemo(() => periodTotals(filtered.filter(isIssued), invoices), [filtered, invoices]);
  const toCollect = useMemo(() => outstanding(filtered, invoices), [filtered, invoices]);
  const drafts = filtered.filter(i => !isIssued(i)).length;

  const handleDelete = async (inv) => {
    if (!canDeleteInvoice(invoices, inv)) {
      toast.info(t.invoice_delete_issued);
      return;
    }
    const ok = await confirm({ message: t.invoice_confirm_delete_draft, danger: true, confirmText: t.delete });
    if (!ok) return;
    if (deleteInvoice(inv.id)) toast.success(t.invoice_deleted);
  };

  const handleDownloadPDF = async (inv) => {
    try {
      if (await downloadInvoicePdf(inv)) toast.success(t.pdf_saved);
    } catch (err) {
      toast.error(t.pdf_error.replace('{error}', errMsg(err) || t.error_unknown));
    }
  };

  const handleEmail = async (inv) => {
    const record = clients.find(c => c.id === inv.clienteId);
    // The client record may be gone: write to the address frozen on the invoice
    const client = record || { id: inv.clienteId, nombre: inv.destinatario?.nombre, email: inv.destinatario?.email };
    if (!client.email) { toast.error(t.email_client_no_email); return; }
    try {
      const { generateInvoicePDF } = await import('../services/pdfInvoiceGenerator');
      const pdfBytes = await generateInvoicePDF(inv, record, useStore.getState().config);
      setEmailing({ invoice: inv, client, pdfBytes });
    } catch (err) {
      toast.error(t.pdf_error.replace('{error}', errMsg(err) || t.error_unknown));
    }
  };

  const handleExportBook = async () => {
    if (filterYear === 'all') return;
    const period = `${filterYear}${filterQuarter ? `-T${filterQuarter}` : ''}`;
    const rows = issuedInPeriod(invoices, filterYear, filterQuarter);
    try {
      const path = await save({ defaultPath: `libro-ingresos-${period}.csv`, filters: [{ name: 'CSV', extensions: ['csv'] }] });
      if (!path) return;
      await writeTextFile(path, incomeBookCsv(rows));
      toast.success(plural(t, 'invoice_book_exported', rows.length));
    } catch (err) {
      toast.error(t.invoice_book_error.replace('{error}', errMsg(err)));
    }
  };

  const iconBtn = 'p-1.5 rounded-button text-sage-400 transition-colors';

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-title text-sage-900">{t.invoices_title}</h1>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            icon={FileSpreadsheet}
            onClick={handleExportBook}
            disabled={filterYear === 'all'}
            title={filterYear === 'all' ? t.invoice_book_pick_year : t.invoice_book_hint}
          >
            {t.invoice_book_export}
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => { setEditInvoice(null); setShowModal(true); }}>
            {t.new_invoice}
          </Button>
        </div>
      </div>

      <SegmentedControl
        ariaLabel={t.invoices_title}
        value={showUnbilled ? 'unbilled' : 'invoices'}
        onChange={v => (v === 'unbilled' ? openView('invoices', { list: 'unbilled' }) : clearViewFocus())}
        options={[
          { value: 'invoices', label: t.invoices_title },
          { value: 'unbilled', label: `${t.unbilled_tab} (${unbilledCount})` },
        ]}
      />

      {showUnbilled ? <UnbilledConsultations groups={unbilled} /> : (
      <>
      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-48">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t.search_placeholder}
            aria-label={t.search_placeholder}
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-sage-300 rounded-button bg-white focus:outline-none focus:border-wellness-400"
          />
        </div>
        <select
          value={filterYear}
          onChange={e => { setFilterYear(e.target.value); if (e.target.value === 'all') setFilterQuarter(0); }}
          aria-label={t.invoices_year}
          className="px-3 py-1.5 text-xs border border-sage-300 rounded-button bg-white text-sage-700 focus:outline-none focus:border-wellness-400"
        >
          <option value="all">{t.invoices_all_years}</option>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={filterQuarter}
          onChange={e => setFilterQuarter(Number(e.target.value))}
          disabled={filterYear === 'all'}
          aria-label={t.invoices_quarter}
          className="px-3 py-1.5 text-xs border border-sage-300 rounded-button bg-white text-sage-700 focus:outline-none focus:border-wellness-400 disabled:opacity-50"
        >
          <option value={0}>{t.invoices_whole_year}</option>
          {QUARTERS.map(q => <option key={q} value={q}>{t.invoices_quarter_n.replace('{n}', q)}</option>)}
        </select>
        <select
          value={filterEstado}
          onChange={e => setFilterEstado(e.target.value)}
          aria-label={t.invoice_status}
          className="px-3 py-1.5 text-xs border border-sage-300 rounded-button bg-white text-sage-700 focus:outline-none focus:border-wellness-400"
        >
          <option value="all">{t.invoices_all_statuses}</option>
          <option value="borrador">{t.invoice_status_draft}</option>
          <option value="emitida">{t.invoice_status_pending}</option>
          <option value="pagada">{t.invoice_status_paid}</option>
          <option value="anulada">{t.invoice_status_cancelled}</option>
        </select>
      </div>

      {/* Period figures (issued invoices; a corrective one subtracts) */}
      {filtered.some(isIssued) && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: t.invoices_base, value: totals.base, hint: t.invoices_base_hint },
            { label: t.invoices_irpf_withheld, value: totals.irpf, hint: t.invoices_irpf_hint },
            { label: t.invoices_paid, value: totals.cobrado, tone: 'text-success' },
            { label: t.invoices_pending, value: toCollect.pendiente, tone: 'text-warning',
              note: toCollect.devolver > 0 ? t.invoices_to_refund.replace('{amount}', formatCurrency(toCollect.devolver)) : null },
          ].map(card => (
            <div key={card.label} title={card.hint} className="bg-white border border-sage-200 rounded-soft p-3 text-center shadow-card">
              <p className="text-xs text-sage-500">{card.label}</p>
              <p className={`text-lg font-bold tabular-nums ${card.tone || 'text-sage-800'}`}>{formatCurrency(card.value)}</p>
              {card.note && <p className="text-[11px] text-sage-500 tabular-nums">{card.note}</p>}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-sage-500">
        {plural(t, 'invoices_count', filtered.length)}
        {drafts > 0 && ` · ${plural(t, 'invoices_drafts', drafts)}`}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={t.no_invoices}
          action={{ label: t.new_invoice, onClick: () => { setEditInvoice(null); setShowModal(true); } }}
        />
      ) : (
        <div className="bg-white border border-sage-200 rounded-soft shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sage-200 bg-sage-50">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_number}</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_client}</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_date}</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_concept}</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_amount}</th>
                <th className="text-center px-4 py-2.5 text-xs font-medium text-sage-500">{t.invoice_status}</th>
                <th className="px-4 py-2.5"><span className="sr-only">{t.actions}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100">
              {visible.map(inv => {
                const issued = isIssued(inv);
                const loc = inv.locationId ? locations.find(l => l.id === inv.locationId) : null;
                const label = inv.numero || t.invoice_status_draft;
                return (
                  <tr key={inv.id} className={`hover:bg-sage-50 transition-colors ${countsInTotals(inv) ? '' : 'opacity-60'}`}>
                    <td className="px-4 py-3 font-mono text-xs text-sage-600">
                      {inv.numero || '—'}
                      {isCorrective(inv) && <span className="block font-sans text-[11px] text-sage-500">{t.invoice_corrects.replace('{number}', inv.rectificaNumero)}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-sage-900">{invoiceClientName(inv, clients) || '—'}</span>
                      {loc && <span className="block text-[11px] text-sage-500">{loc.name}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-sage-500">{formatDate(inv.fecha)}</td>
                    <td className="px-4 py-3 text-xs text-sage-600 max-w-xs truncate">
                      {inv.items?.[0]?.descripcion || inv.concepto || '—'}
                      {inv.items?.length > 1 && (
                        <span className="ml-1.5 text-[11px] bg-sage-100 text-sage-500 px-1.5 py-0.5 rounded-badge">+{inv.items.length - 1}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-sage-800">{formatCurrency(inv.total ?? inv.importe)}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={invoiceStatus(inv)} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {issued && (
                          <>
                            <button onClick={() => handleDownloadPDF(inv)} title={t.download_pdf} aria-label={`${t.download_pdf}: ${label}`} className={`${iconBtn} hover:text-wellness-600 hover:bg-wellness-50`}>
                              <FileDown size={13} />
                            </button>
                            <button onClick={() => handleEmail(inv)} title={t.invoice_send_email} aria-label={`${t.invoice_send_email}: ${label}`} className={`${iconBtn} hover:text-wellness-600 hover:bg-wellness-50`}>
                              <Mail size={13} />
                            </button>
                          </>
                        )}
                        <button onClick={() => { setEditInvoice(inv); setShowModal(true); }} title={issued ? t.invoice_open : t.edit} aria-label={`${issued ? t.invoice_open : t.edit}: ${label}`} className={`${iconBtn} hover:text-sage-700 hover:bg-sage-100`}>
                          <Edit2 size={13} />
                        </button>
                        {!issued && (
                          <button onClick={() => handleDelete(inv)} title={t.delete} aria-label={`${t.delete}: ${label}`} className={`${iconBtn} hover:text-danger hover:bg-danger-light`}>
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ShowMore remaining={remaining} onClick={showMore} />
      </>
      )}

      {showModal && (
        <InvoiceModal
          invoice={editInvoice}
          onClose={() => { setShowModal(false); setEditInvoice(null); }}
        />
      )}
      {emailing && (
        <SendEmailModal
          mode="invoice"
          client={emailing.client}
          invoice={emailing.invoice}
          pdfBytes={emailing.pdfBytes}
          onClose={() => setEmailing(null)}
        />
      )}
      {ConfirmDialog}
    </div>
  );
};

export default Invoices;
