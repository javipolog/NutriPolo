import React, { useState, useMemo } from 'react';
import { Button, Modal, Input, Textarea, SegmentedControl, Combobox, useToast, useConfirm } from './UI';
import useStore, { todayISO, canPushToCalendar, changedFields, filterVisibleConsultations, filterVisiblePersonalEvents } from '../stores/store';
import { useT, useLocale } from '../i18n';
import { AlertTriangle, CheckCircle2, Mail, MessageCircle, Trash2 } from 'lucide-react';
import { googleCalendar, shortGcalError, notesGoToGoogle } from '../services/googleCalendarService';
import { buildNextAppointment, nextAppointment, overlapping } from '../services/dailyWork';
import { reminderSlot } from '../services/reminderService';
import { useReminderActions } from '../hooks/useReminderActions';
import { SendEmailModal } from './SendEmailModal';
import { ExternalWarning } from './PatientSuggestionsInbox';

const BlockedHourWarning = () => {
  const t = useT();
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-warning-light border border-warning/30 rounded-soft text-xs text-warning">
      <AlertTriangle size={14} className="shrink-0" />
      <span>{t.blocked_hours_warning}</span>
    </div>
  );
};

/** What the agenda already has at that time. Only a warning: two may be booked on purpose. */
const OverlapWarning = ({ items, clients }) => {
  const t = useT();
  if (!items.length) return null;
  const name = (x) => clients.find(c => c.id === x.clienteId)?.nombre || x.googleSummary || x.title || t.calendar_no_client;
  return (
    <div role="status" className="flex items-start gap-2 px-3 py-2 bg-warning-light border border-warning/30 rounded-soft text-xs text-warning-dark">
      <AlertTriangle size={14} className="shrink-0 mt-px" aria-hidden="true" />
      <span>{t.consultation_overlap.replace('{list}', items.map(x => `${x.hora} ${name(x)}`).join(', '))}</span>
    </div>
  );
};

export const ConsultationModal = ({ consultation, defaultClientId, defaultDate, defaultHora, onClose }) => {
  const clients = useStore(s => s.clients);
  const addConsultation = useStore(s => s.addConsultation);
  const updateConsultation = useStore(s => s.updateConsultation);
  const addMeasurement = useStore(s => s.addMeasurement);
  const confirmAutoMatch = useStore(s => s.confirmAutoMatch);
  const unlinkAutoMatch = useStore(s => s.unlinkAutoMatch);
  const patientSuggestions = useStore(s => s.patientSuggestions);
  const config = useStore(s => s.config);
  // The client notes of this appointment are written to Google (shown under the field)
  const notesShared = (() => {
    const calId = googleCalendar.pushTargetFor(config.googleCalendar, consultation || { clienteId: null });
    return !!calId && notesGoToGoogle(config.googleCalendar, calId);
  })();
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const isEdit = !!consultation;
  // Phone or email as a hint, to tell apart clients with the same name
  const clientOptions = useMemo(() => [...clients]
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
    .map(c => ({ value: c.id, label: c.nombre, hint: c.telefono || c.email || '' })), [clients]);

  // Reminders act on the saved consultation (live from the store).
  const liveConsultation = useStore(s => consultation ? s.consultations.find(c => c.id === consultation.id) : null);
  const reminderClient = liveConsultation?.estado === 'programada'
    ? clients.find(c => c.id === liveConsultation.clienteId) : null;
  const { sendWhatsApp } = useReminderActions();
  const [showReminderEmail, setShowReminderEmail] = useState(false);
  const reminderInfo = useMemo(() => {
    if (!liveConsultation?.reminders) return '';
    const slot = reminderSlot(liveConsultation);
    const fmt = (iso) => new Date(iso).toLocaleString(undefined, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return ['email', 'whatsapp']
      .map(ch => liveConsultation.reminders[ch])
      .map((r, i) => (r && r.slot === slot && r.at ? `${i === 0 ? 'Email' : 'WhatsApp'} ${fmt(r.at)}` : null))
      .filter(Boolean)
      .join(' · ');
  }, [liveConsultation]);

  // Determine if the source calendar is read-only (external-clinic or personal).
  // In that case, fecha/hora/duracion come from Google and must not be overwritten locally.
  const sourceCal = useMemo(() =>
    (config.googleCalendar?.calendars || []).find(c => c.id === consultation?.sourceCalendarId),
    [config.googleCalendar?.calendars, consultation?.sourceCalendarId]
  );
  const isReadonly = isEdit && sourceCal?.syncMode === 'readonly';
  const isPendingReview = isEdit && consultation?.matchStatus === 'auto-pending-review';

  const proposedClient = useMemo(
    () => clients.find(c => c.id === consultation?.suggestedClienteId),
    [clients, consultation?.suggestedClienteId]
  );

  const [reviewBannerDismissed, setReviewBannerDismissed] = useState(false);

  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    clienteId: defaultClientId || '',
    fecha: defaultDate || todayISO(),
    hora: defaultHora || '09:00',
    // Defaults only for a new appointment: on an existing one (an imported one
    // has none) they would count as an edit and be pushed to Google
    locationId: consultation ? '' : (config.locations?.[0]?.id || ''),
    tipo: consultation ? '' : (config.consultationTypes?.[0] || 'Primera visita'),
    duracion: config.defaultConsultationDuration || 45,
    estado: 'programada',
    notasPrivadas: '',
    notasCliente: '',
    ...consultation,
  });
  // Next appointment, booked on saving. The time follows this one's until changed.
  const consultations = useStore(s => s.consultations);
  const [next, setNext] = useState({ fecha: '', hora: null });
  const changeNext = (data) => { setNext(n => ({ ...n, ...data })); setErrors(e => ({ ...e, next: undefined })); };
  const nextHora = next.hora ?? form.hora;
  const booked = useMemo(() => {
    const today = todayISO();
    const from = form.fecha < today ? { fecha: today, hora: '' } : { fecha: form.fecha, hora: form.hora };
    return nextAppointment(consultations, { id: consultation?.id, clienteId: form.clienteId, ...from });
  }, [consultations, consultation?.id, form.clienteId, form.fecha, form.hora]);
  const longDate = (fecha) => new Date(`${fecha}T00:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const isBlockedHour = (fecha, hora) => {
    if (!fecha || !hora) return false;
    const dow = (new Date(`${fecha}T00:00:00`).getDay() + 6) % 7;   // 0 = Monday
    const h = parseInt(hora.split(':')[0]);
    return (config.blockedHours || []).some(b => b.dayOfWeek === dow && h >= b.startHour && h < b.endHour);
  };
  const personalEvents = useStore(s => s.personalEvents);
  const agenda = useMemo(() => [
    filterVisibleConsultations(consultations, config.googleCalendar),
    filterVisiblePersonalEvents(personalEvents, config.googleCalendar),
  ], [consultations, personalEvents, config.googleCalendar]);
  const overlaps = (slot) => overlapping(...agenda, slot, config.defaultConsultationDuration || 45);
  const [takeMeasurement, setTakeMeasurement] = useState(false);
  const [measureForm, setMeasureForm] = useState({ peso: '', grasaCorporal: '', cintura: '' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const validate = () => {
    const e = {};
    if (!form.clienteId) e.clienteId = t.select_client_error;
    if (!form.fecha) e.fecha = t.field_required;
    if (next.fecha) {
      if (!nextHora) e.next = t.consultation_next_hour_error;
      else if (`${next.fecha}T${nextHora}` <= `${form.fecha}T${form.hora || ''}`) e.next = t.consultation_next_date_error;
    }
    return e;
  };

  // Pushed to the consultation's own calendar (or the default one when it is
  // not linked yet). A failure keeps the change; the next sync retries it.
  const pushToGoogle = (consultationId) => {
    googleCalendar.pushConsultation(consultationId).catch(err => {
      if (import.meta.env.DEV) console.error('[GCal Push]', err);
      toast.error(t.gcal_push_failed.replace('{error}', shortGcalError(err)));
    });
  };

  const handleDelete = async () => {
    const gc = useStore.getState().config.googleCalendar;
    const linked = !!(consultation.googleEventId && consultation.sourceCalendarId);
    const writable = linked && canPushToCalendar(gc, consultation.sourceCalendarId);
    const ok = await confirm({
      title: t.consultation_delete_title,
      message: !linked ? t.consultation_delete_message
        : writable ? t.consultation_delete_message_gcal
        : t.consultation_delete_message_readonly.replace('{calendar}', sourceCal?.name || t.calendar_external),
      danger: true,
    });
    if (!ok) return;
    onClose();
    const { remote } = await googleCalendar.deleteConsultation(consultation.id);
    if (remote === 'pending') toast.info(t.consultation_deleted_gcal_pending);
    else toast.success(t.consultation_deleted, 8000, { label: t.undo_action, onClick: () => useStore.getState().undoDeletion('delete_consultation', consultation.id) });
  };

  const handleInlineConfirm = () => {
    const sg = patientSuggestions.find(s => s.id === consultation?.suggestedFromId);
    if (sg) {
      confirmAutoMatch(sg.id);
    }
    toast.success(t.inbox_confirmed_ok);
    onClose();
  };

  // Linked by the sync (email, phone or unique name) and still untouched.
  const autoLinkedClient = isEdit && liveConsultation?.matchedBy === 'system' && liveConsultation?.matchStatus === 'exact'
    ? clients.find(c => c.id === liveConsultation.clienteId) : null;

  // Wrong patient: unlink without writing to Google, then pick the right one here.
  const handleUnlinkAuto = () => {
    if (!unlinkAutoMatch(consultation.id)) return;
    set('clienteId', '');
    toast.info(t.consultation_unlinked_ok);
  };

  const bookNext = () => {
    if (!next.fecha) return;
    const newC = addConsultation(buildNextAppointment(form, { fecha: next.fecha, hora: nextHora }, config.consultationTypes));
    pushToGoogle(newC.id);
    toast.success(t.consultation_next_booked.replace('{date}', longDate(next.fecha)).replace('{time}', nextHora), 6000);
  };

  const handleSave = () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    if (isEdit) {
      // Only what was edited here: the form is a copy taken on open, and the
      // sync or a reminder may have changed other fields since.
      const changes = changedFields(consultation, form);
      if (Object.keys(changes).length) {
        updateConsultation(consultation.id, changes);
        pushToGoogle(consultation.id);
      }
      toast.success(t.consultation_updated);
      bookNext();
      onClose();
    } else {
      const newC = addConsultation(form);
      if (takeMeasurement && (measureForm.peso || measureForm.grasaCorporal)) {
        addMeasurement({
          clienteId: form.clienteId,
          consultaId: newC.id,
          fecha: form.fecha,
          peso: measureForm.peso ? parseFloat(measureForm.peso) : null,
          grasaCorporal: measureForm.grasaCorporal ? parseFloat(measureForm.grasaCorporal) : null,
          cintura: measureForm.cintura ? parseFloat(measureForm.cintura) : null,
        });
      }
      toast.success(t.consultation_created);
      pushToGoogle(newC.id);
      bookNext();
      onClose();
    }
  };

  return (
    <Modal
      open
      guardChanges
      onClose={onClose}
      title={isEdit ? t.consultation_edit : t.new_consultation}
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {reminderClient && (
            <div className="flex flex-wrap items-center gap-1 mr-auto">
              <span className="text-xs text-sage-500 mr-1">{t.reminders_panel_title}:</span>
              <Button variant="ghost" size="sm" icon={Mail} onClick={() => setShowReminderEmail(true)}>Email</Button>
              <Button variant="ghost" size="sm" icon={MessageCircle} onClick={() => sendWhatsApp(liveConsultation, reminderClient)}>WhatsApp</Button>
              {reminderInfo && <span className="text-[11px] text-sage-400">{t.reminders_last_sent} {reminderInfo}</span>}
            </div>
          )}
          {isEdit && (
            <Button variant="ghost" icon={Trash2} onClick={handleDelete} className={reminderClient ? '' : 'mr-auto'}>
              {t.delete}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>{t.cancel}</Button>
          <Button variant="primary" onClick={handleSave}>{t.save}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Readonly warning */}
        {isReadonly && (
          <div className="flex items-start gap-2 px-3 py-2.5 bg-warning-light border border-warning/30 rounded-soft text-xs text-warning-dark">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              {t.consultation_readonly_warning
                ? t.consultation_readonly_warning.replace('{cal}', sourceCal?.name || t.calendar_external)
                : t.consultation_readonly_external.replace('{calendar}', sourceCal?.name || t.calendar_external)}
            </span>
          </div>
        )}

        {/* Auto-match review banner */}
        {isPendingReview && !reviewBannerDismissed && (
          <div className="p-3 bg-info-light border border-info/30 rounded-soft">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 size={14} className="text-info shrink-0" />
              <span className="text-xs font-semibold text-info-dark">
                {t.consultation_auto_match_title}
                {consultation.matchScore != null && ` · ${t.consultation_auto_match_score.replace('{n}', Math.round(consultation.matchScore * 100))}`}
              </span>
            </div>
            <p className="text-sm text-sage-700 mb-2">
              {t.consultation_auto_match_text} <strong>{proposedClient?.nombre || '?'}</strong>
            </p>
            <div className="mb-2 empty:hidden">
              <ExternalWarning suggestion={patientSuggestions.find(s => s.id === consultation.suggestedFromId)} showContact />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={handleInlineConfirm}>
                {t.inbox_confirm}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setReviewBannerDismissed(true)}>
                {t.inbox_pick_other}
              </Button>
            </div>
          </div>
        )}

        {/* Client */}
        <div>
          <label htmlFor="consultation-client" className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_client} *</label>
          <Combobox
            id="consultation-client"
            value={form.clienteId}
            onChange={v => set('clienteId', v)}
            placeholder={t.search_clients}
            emptyText={t.no_results}
            error={errors.clienteId}
            options={clientOptions}
          />
          {errors.clienteId && <p className="text-xs text-danger mt-1">{errors.clienteId}</p>}
        </div>

        {/* Date + time */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_date} *</label>
            <Input type="date" value={form.fecha} onChange={e => set('fecha', e.target.value)} error={errors.fecha} disabled={isReadonly} />
          </div>
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_hour}</label>
            <Input type="time" value={form.hora} onChange={e => set('hora', e.target.value)} disabled={isReadonly} />
          </div>
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_duration}</label>
            <Input type="number" value={form.duracion} onChange={e => set('duracion', e.target.value === '' ? '' : Number(e.target.value))} disabled={isReadonly} />
          </div>
        </div>

        {isBlockedHour(form.fecha, form.hora) && <BlockedHourWarning />}
        {form.estado === 'programada' && (
          <OverlapWarning clients={clients} items={overlaps({ ...form, id: consultation?.id })} />
        )}

        {/* Location + type */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_location}</label>
            <select value={form.locationId} onChange={e => set('locationId', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-sage-300 rounded-button bg-white text-sage-700 focus:outline-none focus:border-wellness-400">
              {!form.locationId && <option value="">{t.not_specified}</option>}
              {(config.locations || []).map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_type}</label>
            <select value={form.tipo} onChange={e => set('tipo', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-sage-300 rounded-button bg-white text-sage-700 focus:outline-none focus:border-wellness-400">
              {!form.tipo && <option value="">{t.not_specified}</option>}
              {(config.consultationTypes || []).map(tp => (
                <option key={tp} value={tp}>{tp}</option>
              ))}
              {/* A type no longer in Settings stays visible */}
              {form.tipo && !(config.consultationTypes || []).includes(form.tipo) && <option value={form.tipo}>{form.tipo}</option>}
            </select>
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_status}</label>
          <SegmentedControl
            ariaLabel={t.consultation_status}
            value={form.estado}
            onChange={v => set('estado', v)}
            options={['programada', 'completada', 'cancelada', 'no_show'].map(s => ({ value: s, label: t[`status_${s}`] || s }))}
          />
        </div>

        {/* Notes */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_private_notes}</label>
            <Textarea value={form.notasPrivadas} onChange={e => set('notasPrivadas', e.target.value)} rows={3} placeholder={t.only_you_placeholder} />
          </div>
          <div>
            <label className="block text-xs font-medium text-sage-600 mb-1">{t.consultation_client_notes}</label>
            <Textarea value={form.notasCliente} onChange={e => set('notasCliente', e.target.value)} rows={3} placeholder={t.consultation_client_notes_placeholder} />
            {/* Where these notes end up (see notesGoToGoogle) */}
            {notesShared && <p className="text-[11px] text-warning mt-1">{t.consultation_notes_to_google}</p>}
          </div>
        </div>

        {/* Next appointment: booked with this one's client, place and length */}
        <fieldset className="border border-sage-200 rounded-soft p-4 space-y-3">
          <legend className="text-xs font-medium text-sage-600 px-1">{t.consultation_next}</legend>
          {booked ? (
            <p className="flex items-center gap-2 text-sm text-sage-700">
              <CheckCircle2 size={14} className="text-success shrink-0" aria-hidden="true" />
              {t.consultation_next_exists.replace('{date}', longDate(booked.fecha))}{booked.hora && !booked.allDay ? `, ${booked.hora}` : ''}
            </p>
          ) : consultation?.proximaCita > todayISO() && !next.fecha && (
            // Written down before this field booked anything
            <p className="flex flex-wrap items-center gap-2 text-sm text-sage-700">
              {t.consultation_next_noted.replace('{date}', longDate(consultation.proximaCita))}
              <Button size="sm" variant="secondary" onClick={() => changeNext({ fecha: consultation.proximaCita })}>
                {t.consultation_next_use}
              </Button>
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="next-date" className="block text-xs text-sage-500 mb-1">{t.consultation_date}</label>
              <Input id="next-date" type="date" min={form.fecha} value={next.fecha} onChange={e => changeNext({ fecha: e.target.value })} error={errors.next} />
            </div>
            <div>
              <label htmlFor="next-time" className="block text-xs text-sage-500 mb-1">{t.consultation_hour}</label>
              <Input id="next-time" type="time" value={nextHora} onChange={e => changeNext({ hora: e.target.value })} disabled={!next.fecha} />
            </div>
          </div>
          {next.fecha && nextHora && !errors.next && (
            <p className="text-xs text-sage-600">
              {t.consultation_next_hint.replace('{date}', longDate(next.fecha)).replace('{time}', nextHora)}
            </p>
          )}
          {next.fecha && isBlockedHour(next.fecha, nextHora) && <BlockedHourWarning />}
          {next.fecha && (
            <OverlapWarning clients={clients} items={overlaps({ fecha: next.fecha, hora: nextHora, duracion: form.duracion })} />
          )}
        </fieldset>

        {/* Measurement section */}
        {!isEdit && (
          <div className="border border-sage-200 rounded-soft p-4">
            <label className="flex items-center gap-2 cursor-pointer mb-3">
              <input
                type="checkbox"
                checked={takeMeasurement}
                onChange={e => setTakeMeasurement(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm font-medium text-sage-700">{t.consultation_measurement}</span>
            </label>
            {takeMeasurement && (
              <div className="grid grid-cols-3 gap-3">
                {[['peso', t.measurement_weight], ['grasaCorporal', t.measurement_body_fat], ['cintura', t.measurement_waist]].map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-xs text-sage-500 mb-1">{label}</label>
                    <input
                      type="number" step="0.1"
                      value={measureForm[field]}
                      onChange={e => setMeasureForm(f => ({ ...f, [field]: e.target.value }))}
                      className="w-full px-3 py-1.5 text-sm border border-sage-300 rounded-button bg-white focus:outline-none focus:border-wellness-400"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Audit footer */}
      {autoLinkedClient ? (
        <p className="text-xs text-sage-500 text-center mt-3">
          {t.consultation_matched_via
            .replace('{name}', autoLinkedClient.nombre)
            .replace('{via}', t[`match_via_${liveConsultation.matchedVia || 'name'}`])
            .replace('{date}', new Date(liveConsultation.matchedAt).toLocaleDateString(locale))}
          {' · '}
          <button onClick={handleUnlinkAuto} className="font-medium text-wellness-700 hover:underline">
            {t.consultation_unlink_auto}
          </button>
        </p>
      ) : isEdit && consultation?.matchedAt && (
        <p className="text-xs text-sage-400 text-center mt-3">
          {consultation.matchedBy === 'user'
            ? t.consultation_matched_user.replace('{confirmed}', new Date(consultation.matchedByAt || consultation.matchedAt).toLocaleDateString(locale)).replace('{detected}', new Date(consultation.matchedAt).toLocaleDateString(locale))
            : t.consultation_matched_auto.replace('{date}', new Date(consultation.matchedAt).toLocaleDateString(locale))
          }
        </p>
      )}

      {ConfirmDialog}

      {showReminderEmail && reminderClient && (
        <SendEmailModal
          mode="appointment"
          client={reminderClient}
          consultation={liveConsultation}
          onSent={({ manual }) => useStore.getState().setConsultationReminder(liveConsultation.id, 'email', {
            status: manual ? 'manual' : 'sent', at: new Date().toISOString(), slot: reminderSlot(liveConsultation),
          })}
          onClose={() => setShowReminderEmail(false)}
        />
      )}
    </Modal>
  );
};

export default ConsultationModal;
