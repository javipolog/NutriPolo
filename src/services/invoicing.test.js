import { describe, it, expect } from 'vitest';
import {
  nextInvoiceNumber, issueProblems, issueFields, invoiceParties, correctiveDraft, cancelsInFull,
  billedConsultationIds, unbilledByClient, collectedInvoices, outstanding, invoiceStatus, issuedInPeriod, periodTotals, incomeBookCsv, isValidIban, formatIban, quarterOf,
} from './invoicing';

const config = { nombre: 'Nutricionista Ejemplo', nif: '00000000T', direccion: 'C/ Mayor 1', iban: 'ES91 2100 0418 4502 0005 1332' };
const client = { id: 'k1', nombre: 'Ana Ejemplo', nif: '11111111H', calle: 'C/ Sol 2', codigoPostal: '03600', ciudad: 'Elda' };
const issued = (over) => ({ id: over.numero, emitidaAt: '2026-01-01T10:00:00Z', estado: 'pendiente', ...over });

describe('numbering', () => {
  it('counts each series and year on its own', () => {
    const invoices = [issued({ numero: 'NP-2026-001' }), issued({ numero: 'NP-2026-002' }), issued({ numero: 'NP-2025-007' }), issued({ numero: 'R-2026-001' })];
    expect(nextInvoiceNumber(invoices, '2026-03-01')).toBe('NP-2026-003');
    expect(nextInvoiceNumber(invoices, '2025-12-31')).toBe('NP-2025-008');
    expect(nextInvoiceNumber(invoices, '2026-03-01', 'R')).toBe('R-2026-002');
    expect(nextInvoiceNumber([], '2027-01-01', 'R')).toBe('R-2027-001');
  });
});

describe('issuing', () => {
  const draft = { id: 'd1', fecha: '2026-03-10', irpfPct: 0, items: [] };

  it('freezes the issuer and client data and takes the next number', () => {
    const fields = issueFields(draft, client, config, [issued({ numero: 'NP-2026-004', fecha: '2026-03-01' })], '2026-03-10T09:00:00Z');
    expect(fields.numero).toBe('NP-2026-005');
    expect(fields.emisor).toMatchObject({ nombre: 'Nutricionista Ejemplo', nif: '00000000T' });
    expect(fields.destinatario).toMatchObject({ nombre: 'Ana Ejemplo', nif: '11111111H', ciudad: 'Elda' });
  });

  it('prints the frozen data even after the records change', () => {
    const inv = { ...draft, ...issueFields(draft, client, config, [], 'now') };
    const parties = invoiceParties(inv, { ...client, calle: 'Otra calle', nombre: 'Ana Cambiada' }, { ...config, direccion: 'Nueva' });
    expect(parties.destinatario.calle).toBe('C/ Sol 2');
    expect(parties.emisor.direccion).toBe('C/ Mayor 1');
    // A draft shows the current data
    expect(invoiceParties(draft, { ...client, calle: 'Otra calle' }, config).destinatario.calle).toBe('Otra calle');
  });

  it('lists what is missing before issuing', () => {
    expect(issueProblems(draft, client, config, [])).toEqual([]);
    expect(issueProblems(draft, client, { ...config, nif: ' ' }, []).map(p => p.code)).toEqual(['issuer_nif']);
    // With IRPF withholding the client is a company or a professional
    expect(issueProblems({ ...draft, irpfPct: 15 }, { nombre: 'Clínica' }, config, []).map(p => p.code))
      .toEqual(['recipient_nif', 'recipient_address']);
  });

  it('does not issue an invoice dated before the last one of its series', () => {
    const last = issued({ numero: 'NP-2026-003', fecha: '2026-03-20' });
    const [problem] = issueProblems(draft, client, config, [last]);
    expect(problem).toMatchObject({ code: 'date_before_last', last: { numero: 'NP-2026-003' } });
    expect(issueProblems({ ...draft, fecha: '2026-03-20' }, client, config, [last])).toEqual([]);
    // Another year is another series
    expect(issueProblems({ ...draft, fecha: '2025-12-30' }, client, config, [last])).toEqual([]);
  });
});

describe('corrective invoices', () => {
  const original = issued({ numero: 'NP-2026-010', fecha: '2026-02-01', clienteId: 'k1', ivaPct: 0, irpfPct: 15, total: 51,
    items: [{ id: 'a', descripcion: 'Consulta', cantidad: 1, precioUnitario: 60, consultationId: 'c1' }] });

  it('starts as a full cancellation of the original', () => {
    let n = 0;
    const draft = correctiveDraft(original, { fecha: '2026-03-01', generateId: () => `x${++n}` });
    expect(draft).toMatchObject({ tipo: 'rectificativa', rectificaA: original.id, rectificaNumero: 'NP-2026-010', irpfPct: 15 });
    expect(draft.items).toEqual([{ id: 'x1', descripcion: 'Consulta', cantidad: 1, precioUnitario: -60, consultationId: null }]);
    expect(issueProblems(draft, client, config, []).map(p => p.code)).toEqual(['corrective_reason']);
    expect(issueProblems({ ...draft, motivoRectificacion: 'Importe erróneo' }, client, config, [])).toEqual([]);
  });

  it('is not dated before the invoice it corrects', () => {
    const draft = { ...correctiveDraft(original, { fecha: '2026-01-31', generateId: () => 'x' }), motivoRectificacion: 'Error' };
    expect(issueProblems(draft, client, config, []).map(p => p.code)).toEqual(['date_before_original']);
  });

  it('knows when it cancels the original in full', () => {
    expect(cancelsInFull({ total: -51 }, original)).toBe(true);
    expect(cancelsInFull({ total: -20 }, original)).toBe(false);
  });

  it('frees the consultations of a cancelled invoice', () => {
    expect(billedConsultationIds([original])).toEqual(new Set(['c1']));
    expect(billedConsultationIds([{ ...original, estado: 'anulada' }])).toEqual(new Set());
  });
});

describe('collected and pending', () => {
  const inv = (id, total, over = {}) => issued({ id, numero: id, fecha: '2026-03-01', total, baseImponible: total, ...over });
  const fix = (id, of, total, over = {}) => inv(id, total, { tipo: 'rectificativa', rectificaA: of, ...over });
  const paid = { estado: 'pagada', fechaCobro: '2026-03-02' };
  const figures = (list) => ({ ...outstanding(list), cobrado: periodTotals(list).cobrado });

  it('leaves drafts out, paid or not', () => {
    const list = [inv('a', 40), inv('b', 50, paid), inv('d', 999, { emitidaAt: undefined }), inv('e', 999, { emitidaAt: undefined, ...paid })];
    expect(figures(list)).toEqual({ pendiente: 40, count: 1, devolver: 0, cobrado: 50 });
    expect(list.map(invoiceStatus)).toEqual(['emitida', 'pagada', 'borrador', 'borrador']);
  });

  it('has nothing to collect nor to give back when an unpaid invoice is cancelled', () => {
    const cancelled = inv('a', 40, { estado: 'anulada', rectificadaPor: ['r'] });
    expect(figures([cancelled, fix('r', 'a', -40)])).toEqual({ pendiente: 0, count: 0, devolver: 0, cobrado: 0 });
    // Even if the corrective one was marked as paid
    expect(figures([cancelled, fix('r', 'a', -40, paid)])).toEqual({ pendiente: 0, count: 0, devolver: 0, cobrado: 0 });
  });

  it('gives back what was paid for a cancelled invoice', () => {
    const cancelled = inv('a', 40, { estado: 'anulada', fechaCobro: '2026-03-02', rectificadaPor: ['r'] });
    expect(figures([cancelled, fix('r', 'a', -40)])).toEqual({ pendiente: 0, count: 0, devolver: 40, cobrado: 40 });
    expect(figures([cancelled, fix('r', 'a', -40, paid)])).toEqual({ pendiente: 0, count: 0, devolver: 0, cobrado: 0 });
  });

  it('takes a partial correction off what is left to collect', () => {
    const partial = inv('a', 40, { rectificadaPor: ['r'] });
    expect(figures([partial, fix('r', 'a', -10), inv('b', 5)])).toEqual({ pendiente: 35, count: 2, devolver: 0, cobrado: 0 });
    // The corrective one of another period still counts
    expect(outstanding([partial], [partial, fix('r', 'a', -10)]).pendiente).toBe(30);
    expect(collectedInvoices([{ ...partial, ...paid }, fix('r', 'a', -10, paid)])).toHaveLength(2);
  });

  it('counts a corrective one listed without its original (another period)', () => {
    const only = (r, original) => outstanding([r], [original, r]);
    const cancelledPaid = inv('a', 40, { estado: 'anulada', fechaCobro: '2026-03-02', rectificadaPor: ['r'] });
    expect(only(fix('r', 'a', -40), cancelledPaid)).toEqual({ pendiente: 0, count: 0, devolver: 40 });
    expect(only(fix('r', 'a', -10), inv('a', 40, paid))).toEqual({ pendiente: 0, count: 0, devolver: 10 });
    expect(only(fix('r', 'a', 15), inv('a', 40, paid))).toEqual({ pendiente: 15, count: 1, devolver: 0 });
    // Already settled, or nothing had been paid: nothing to give back
    expect(only(fix('r', 'a', -40, paid), cancelledPaid)).toEqual({ pendiente: 0, count: 0, devolver: 0 });
    expect(only(fix('r', 'a', -10), inv('a', 40))).toEqual({ pendiente: 0, count: 0, devolver: 0 });
  });
});

describe('income book', () => {
  const invoices = [
    issued({ numero: 'NP-2026-002', fecha: '2026-04-02', estado: 'pagada', fechaCobro: '2026-04-05', baseImponible: 60, ivaPct: 0, ivaImporte: 0, irpfPct: 15, irpfImporte: 9, total: 51,
      destinatario: { nombre: 'Clínica; "Sol"', nif: 'B00000000' } }),
    issued({ numero: 'NP-2026-001', fecha: '2026-01-15', baseImponible: 40, ivaImporte: 0, irpfImporte: 0, total: 40, estado: 'anulada', rectificadaPor: ['r1'] }),
    issued({ numero: 'R-2026-001', tipo: 'rectificativa', rectificaNumero: 'NP-2026-001', fecha: '2026-01-20', baseImponible: -40, ivaImporte: 0, irpfImporte: 0, total: -40 }),
    issued({ numero: 'NP-2025-009', fecha: '2025-12-30', baseImponible: 100, total: 100 }),
    { id: 'draft', fecha: '2026-02-01', baseImponible: 999, total: 999 },
    // Marked "anulada" by hand before corrective invoices existed: not income
    issued({ numero: 'NP-2026-003', fecha: '2026-05-01', baseImponible: 30, total: 30, estado: 'anulada' }),
  ];

  it('takes issued invoices of the period, oldest first', () => {
    expect(issuedInPeriod(invoices, 2026).map(i => i.numero)).toEqual(['NP-2026-001', 'R-2026-001', 'NP-2026-002', 'NP-2026-003']);
    expect(issuedInPeriod(invoices, 2026, 2).map(i => i.numero)).toEqual(['NP-2026-002', 'NP-2026-003']);
    expect(quarterOf('2026-12-31')).toBe(4);
  });

  it('adds up the period, with corrective invoices cancelling the original', () => {
    expect(periodTotals(issuedInPeriod(invoices, 2026))).toEqual({ base: 60, iva: 0, irpf: 9, total: 51, cobrado: 51 });
  });

  it('exports a CSV that opens right in a Spanish Excel', () => {
    const csv = incomeBookCsv(issuedInPeriod(invoices, 2026, 2));
    expect(csv.startsWith('﻿Fecha;Número;Tipo')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines[1]).toBe('02/04/2026;NP-2026-002;Ordinaria;;"Clínica; ""Sol""";B00000000;60,00;0,00;0,00;15,00;9,00;51,00;Cobrada;05/04/2026;');
    expect(lines.at(-1)).toBe(';;;;TOTAL;;60,00;;0,00;;9,00;51,00;;;');
  });

  it('never lets a client name run as a formula in Excel', () => {
    const rows = [issued({ numero: 'NP-2026-004', fecha: '2026-06-01', baseImponible: -40, total: -40,
      destinatario: { nombre: '=HYPERLINK("http://x","clic")', nif: '+34 600' } })];
    const line = incomeBookCsv(rows).trim().split('\r\n')[1].split(';');
    expect(line[4]).toBe(`"'=HYPERLINK(""http://x"",""clic"")"`);
    expect(line[5]).toBe("'+34 600");
    // Negative amounts stay numbers
    expect(line[6]).toBe('-40,00');
  });
});

describe('IBAN', () => {
  it('checks the control digits', () => {
    expect(isValidIban('ES91 2100 0418 4502 0005 1332')).toBe(true);
    expect(isValidIban('ES92 2100 0418 4502 0005 1332')).toBe(false);
    expect(isValidIban('1234')).toBe(false);
    expect(formatIban('es9121000418450200051332')).toBe('ES91 2100 0418 4502 0005 1332');
  });
});

describe('unbilledByClient', () => {
  it('groups what is left to bill, newest client first', () => {
    const done = (id, clienteId, fecha, estado = 'completada') => ({ id, clienteId, fecha, estado });
    const groups = unbilledByClient([
      done('a1', 'a', '2026-10-01'), done('b1', 'b', '2026-10-05'), done('a2', 'a', '2026-10-09'),
      done('billed', 'b', '2026-10-08'), done('planned', 'b', '2026-10-30', 'programada'), done('nobody', null, '2026-10-02'),
    ], [{ estado: 'pendiente', items: [{ consultationId: 'billed' }] }]);
    expect(groups.map(g => [g.clienteId, g.consultations.map(c => c.id)])).toEqual([['a', ['a2', 'a1']], ['b', ['b1']]]);
  });
});
