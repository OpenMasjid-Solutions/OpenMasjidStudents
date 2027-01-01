// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** One family's billing (admin/finance window): balance, per-student fee assignment + discount,
 *  invoices (with void), a manual-payment form, and the payments ledger (with reverse). Money is
 *  integer cents end-to-end; the server ledger is the source of truth. RTL-safe.
 *
 *  `focusStudentId` is the child the window was opened FOR — pressing a name in the year view lands
 *  here, so the payment form and the charge form start on that child instead of asking again. The
 *  window still shows the whole household, because one adult pays for all of them. */
import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer, Pencil, Repeat, Users } from 'lucide-react';
import { describeMethod, methodTitle } from '../lib/paymentMethod';
import { trpc } from '../lib/trpc';
import { monthLabel } from '../lib/months';
import { formatMoney, parseCents, parseSignedCents } from '../lib/money';
import { formatDate, type DateFormat } from '../lib/dates';
import { printable, useUnsaved } from '../lib/embed';
import { useWindows } from './Windows';
import { InvoiceGenFields, PeriodMonthSelect, useInvoiceGen } from './InvoiceGenFields';
import { FamilyDetail } from '../routes/admin/FamilyDetail';

/** The channels the office can record by hand. Kept in step with the server's
 *  `MANUAL_PAYMENT_CHANNELS` by the router's own input type — `recordManualPayment` types `channel`
 *  as its zod enum, so if this list drifts, `tsc` fails here rather than at runtime. Declared in the
 *  web rather than imported so no server code is pulled into the browser bundle. */
const MANUAL_CHANNELS = ['cash', 'check', 'ach', 'zelle', 'other'] as const;
type ManualChannel = (typeof MANUAL_CHANNELS)[number];

export function FamilyBilling({ familyId, currency, focusStudentId }: { familyId: string; currency: string; focusStudentId?: string }) {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const { open } = useWindows();
  const billing = trpc.billing.familyBilling.useQuery({ familyId });
  const fees = trpc.billing.familyFees.useQuery({ familyId });
  const plans = trpc.billing.feePlanList.useQuery();
  const assign = trpc.billing.assignFee.useMutation();
  const unassign = trpc.billing.unassignFee.useMutation();
  const setOverride = trpc.billing.setFeeOverride.useMutation();
  const items = trpc.billing.chargeItemList.useQuery();
  const chargesQ = trpc.billing.chargeList.useQuery({ familyId });
  const chargeAdd = trpc.billing.chargeAdd.useMutation();
  const chargeVoid = trpc.billing.chargeVoid.useMutation();
  const generate = trpc.billing.generateFamily.useMutation();
  const voidInv = trpc.billing.voidInvoice.useMutation();
  const pay = trpc.billing.recordManualPayment.useMutation();
  const reverse = trpc.billing.reversePayment.useMutation();

  // The month and the label template, seeded from the server's saved wording — shared with the Billing
  // tab's whole-school form so the two cannot drift apart (components/InvoiceGenFields).
  const { gen, setGen, made, ready: genReady } = useInvoiceGen();
  // Start on the child the window was opened for. Nothing re-syncs this afterwards on purpose: once
  // the office has picked a different sibling, moving it back under them would be the bug.
  const [payment, setPayment] = useState<{ studentId: string; amount: string; channel: ManualChannel; occurredAt: string; memo: string }>({ studentId: focusStudentId ?? '', amount: '', channel: 'cash', occurredAt: '', memo: '' });
  const display = trpc.settings.display.useQuery().data;
  /** The school's own today unless somebody picked another day. This browser's was the UTC one. */
  const payDate = payment.occurredAt || (display?.today ?? '');
  /** Which fee assignment is having its per-student amount edited, if any. */
  const [override, setOverrideForm] = useState<{ feeId: string; amount: string; note: string } | null>(null);
  /** `bill: 'now'` is the default — its own bill, due today, rather than waiting on a period's run. */
  const [charge, setCharge] = useState({ studentId: focusStudentId ?? '', chargeItemId: '', label: '', amount: '', periodKey: '', note: '', bill: 'now' as 'now' | 'period' });
  /** A credit has to reduce a bill, so it can only go ON a period (§ billChargeNow). */
  const isCredit = (parseSignedCents(charge.amount) ?? 0) < 0;
  /** Which child's year is being quoted, or null when the panel is shut. Asked per child because the
   *  fees are per child and so is the figure a parent wants. */
  const [yearFor, setYearFor] = useState<string | null>(null);
  const year = trpc.billing.yearTotal.useQuery({ studentId: yearFor ?? '' }, { enabled: !!yearFor });

  /** The standing arrangement panel — which child it is open for, and their current settings. */
  const [standingFor, setStandingFor] = useState<string | null>(null);
  const standing = trpc.billing.standingGet.useQuery({ studentId: standingFor ?? '' }, { enabled: !!standingFor });
  const setStanding = trpc.billing.standingSet.useMutation();
  /** The memo is held locally and saved on blur — a mutation per keystroke would be one write per letter. */
  const [standingMemo, setStandingMemo] = useState('');
  useEffect(() => setStandingMemo(standing.data?.memo ?? ''), [standing.data?.memo]);

  /**
   * Save one field, sending the whole arrangement.
   *
   * The full shape every time rather than a patch: the server upserts one row, and a partial save would
   * need it to merge — which is a second place holding an opinion about what the arrangement is. The
   * current values come from the query, so this cannot write a stale channel over a fresh one.
   */
  async function saveStanding(patch: { enabled?: boolean; channel?: string; dayOfMonth?: number; memo?: string }) {
    if (!standingFor || !standing.data) return;
    const d = standing.data;
    await setStanding.mutateAsync({
      studentId: standingFor,
      enabled: patch.enabled ?? d.enabled,
      channel: (patch.channel ?? d.channel) as ManualChannel,
      dayOfMonth: patch.dayOfMonth ?? d.dayOfMonth,
      memo: patch.memo ?? standingMemo,
    });
    await utils.billing.standingGet.invalidate({ studentId: standingFor });
  }
  const [chargeErr, setChargeErr] = useState<string | null>(null);
  useUnsaved(!!(payment.amount || payment.memo), override && { ...override, id: override.feeId }, !!(charge.chargeItemId || charge.label || charge.amount || charge.note));
  const money = (c: number) => formatMoney(c, currency);
  /** How this masjid writes dates (0.47.0). `settings.display` — admin AND finance, unlike
   *  `settings.get`, and this screen is finance's. */
  const dateFormat = (display?.dateFormat ?? 'iso') as DateFormat;
  /** Whose invoice / payment this is. Every row carries a child now, so the tables say so. */
  const nameOf = (studentId: string) => {
    const s = (billing.data?.students ?? []).find((k) => k.id === studentId);
    return s ? s.fullName : '';
  };

  const refresh = async () => {
    await utils.billing.familyBilling.invalidate({ familyId });
    await utils.billing.familyFees.invalidate({ familyId });
    await utils.billing.chargeList.invalidate({ familyId });
    // The year grid's "Paying" column and month cells both derive from these.
    await utils.billing.yearGrid.invalidate();
  };

  async function doGenerate(e: FormEvent) {
    e.preventDefault();
    if (!genReady) return;
    // The TEMPLATE goes to the server, which resolves the tags from the period key it files under — so
    // the label and the month cannot disagree, and the wording is remembered for next month and for the
    // nightly job (billing/period.ts resolveInvoiceLabel).
    await generate.mutateAsync({ familyId, periodKey: gen.periodKey, labelTemplate: gen.label.trim(), dueDate: gen.dueDate || undefined });
    // The month and the wording stay put: generating for one household is usually followed by another,
    // and re-picking the same month every time is the annoying part. Only the due date clears.
    //
    // A label typed here is NOT saved as the madrasah's default (the server only remembers the
    // whole-school run's) — this form is usually a catch-up for one family, and their wording should not
    // become everybody's.
    made();
    await refresh();
  }
  async function doPay(e: FormEvent) {
    e.preventDefault();
    const cents = parseCents(payment.amount);
    // The date is required as well — a cleared date box used to reach the server and come back as a raw
    // constraint error (0.48.0). Same guard as the Billing tab's own payment box.
    if (!cents || cents < 1 || !payment.studentId || !payDate) return;
    await pay.mutateAsync({ studentId: payment.studentId, amountCents: cents, channel: payment.channel, occurredAt: payDate, memo: payment.memo.trim() || undefined });
    // The child stays selected: several siblings paying at once is several records in a row, and
    // re-picking the same name every time would be the annoying part.
    setPayment({ ...payment, amount: '', memo: '' });
    await refresh();
  }

  /** Save (or clear) one student's own amount for a plan they already carry — the "override instead
   *  of minting a whole new plan" path. A blank amount clears it back to the plan's price. */
  async function saveOverride(e: FormEvent) {
    e.preventDefault();
    if (!override) return;
    const cents = override.amount.trim() ? parseCents(override.amount) : null;
    await setOverride.mutateAsync({ id: override.feeId, overrideAmountCents: cents, note: override.note.trim() });
    setOverrideForm(null);
    await refresh();
  }

  async function addCharge(e: FormEvent) {
    e.preventDefault();
    setChargeErr(null);
    // Signed: a negative charge credits the student (a refund or scholarship), which the
    // owed-amount parser rejects.
    const cents = parseSignedCents(charge.amount);
    if (!charge.studentId || cents === null || cents === 0) return;
    if (!charge.chargeItemId && !charge.label.trim()) return;
    try {
      await chargeAdd.mutateAsync({
        studentId: charge.studentId,
        source: charge.chargeItemId
          ? { kind: 'item', chargeItemId: charge.chargeItemId, amountCents: cents }
          : { kind: 'custom', label: charge.label.trim(), amountCents: cents },
        bill: cents < 0 ? 'period' : charge.bill,
        ...(charge.periodKey.trim() ? { periodKey: charge.periodKey.trim() } : {}),
        ...(charge.note.trim() ? { note: charge.note.trim() } : {}),
      });
      setCharge({ studentId: '', chargeItemId: '', label: '', amount: '', periodKey: '', note: '', bill: 'now' });
      await refresh();
    } catch (err) {
      setChargeErr((err as Error).message);
    }
  }

  const bal = billing.data?.balance;
  const autopay = billing.data?.autopay;
  /** "Visa ···· 4242" / "Chase ···· 6789" — the same descriptor the parent's own screen renders, so the
   *  office and the family cannot end up naming different things. */
  const autopayMethod = autopay?.method ? methodTitle(describeMethod(autopay.method), t('family.savedMethod')) : null;
  const activePlans = plans.data ?? [];
  // Group the flat (student × assignment) rows by student: a student with no fee has one row with
  // a null feeId; a student with N plans has N rows. Grouping lets us show every assigned plan AND
  // always offer an "assign another" dropdown (multiple plans per student are allowed).
  const feeGroups = (() => {
    const m = new Map<
      string,
      {
        name: string;
        fees: { feeId: string; feePlanId: string; feePlanName: string; amountCents: number; overrideAmountCents: number | null; effectiveAmountCents: number | null; note: string | null }[];
      }
    >();
    for (const r of fees.data ?? []) {
      const g = m.get(r.studentId) ?? { name: r.fullName, fees: [] };
      if (r.feeId && r.feePlanId) {
        g.fees.push({
          feeId: r.feeId,
          feePlanId: r.feePlanId,
          feePlanName: r.feePlanName ?? '',
          amountCents: r.amountCents ?? 0,
          overrideAmountCents: r.overrideAmountCents,
          effectiveAmountCents: r.effectiveAmountCents,
          note: r.note,
        });
      }
      m.set(r.studentId, g);
    }
    return [...m.entries()];
  })();

  return (
    <div className="win-content">
      {/* Balance */}
      <section className="section glass" style={{ padding: '1rem 1.1rem' }}>
        <div className="section-head">
          <h2>{t('billing.balance')}</h2>
          {/* The people record is one press away — the year view now opens THIS window on a name, so
              guardians, contacts and the children themselves need a door from here. */}
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => open({ title: t('billing.familyRecord'), wide: true, dedupeKey: `family:${familyId}`, icon: <Users size={15} />, node: <FamilyDetail familyId={familyId} /> })}>
            <Users size={14} /> {t('billing.familyRecord')}
          </button>
          <a className="btn btn--ghost btn--sm" href={printable(`/statements/family/${familyId}`)} target="_blank" rel="noopener noreferrer"><Printer size={14} /> {t('billing.printStatement')}</a>
        </div>
        {bal && (
          <div className="bal-big" style={{ color: bal.owedCents > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
            {bal.owedCents > 0 ? money(bal.owedCents) : bal.creditCents > 0 ? `${money(bal.creditCents)} ${t('billing.credit')}` : money(0)}
          </div>
        )}
        {/* AUTOPAY, where the volunteer is standing (0.48.0). Nothing in the office ever showed this, so a
            family whose card pays them on Friday looked exactly like one that had ignored two reminders.
            Worded as the HOUSEHOLD's, because that is what the enrollment is (§13.3) — the parent's own
            screen has one switch for the family, and implying it belongs to one child would be a lie the
            office would repeat down the phone. */}
        {autopay?.enabled ? (
          <p className="chip is-accent" style={{ marginBlockStart: '0.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Repeat size={13} />
            {autopayMethod ? t('billing.autopayOnWith', { method: autopayMethod }) : t('billing.autopayOn')}
          </p>
        ) : (
          <p className="hint" style={{ marginBlockStart: '0.6rem' }}>{t('billing.autopayOff')}</p>
        )}
      </section>

      {/* Fees + discount */}
      <section className="section glass" style={{ padding: '1rem 1.1rem' }}>
        <div className="section-head"><h2>{t('billing.fees')}</h2></div>
        {feeGroups.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.9rem' }}>{t('billing.noStudents')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {feeGroups.map(([studentId, g]) => {
              const assigned = new Set(g.fees.map((f) => f.feePlanId));
              const available = activePlans.filter((p) => !assigned.has(p.id));
              return (
                <div key={studentId} className="glass-inset" style={{ padding: '0.5rem 0.7rem', borderRadius: 'var(--radius-button)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ flex: '1 1 10rem' }}>{g.name}</span>
                  {g.fees.map((f) => {
                    const overridden = f.overrideAmountCents !== null;
                    return (
                      <span key={f.feeId} className={`chip ${overridden ? 'is-accent' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        {f.feePlanName} ·{' '}
                        {overridden ? (
                          // Show what is actually billed, with the plan's price struck through, so an
                          // override is visible at a glance rather than looking like a wrong amount.
                          <>
                            <s className="muted">{money(f.amountCents)}</s> {money(f.effectiveAmountCents ?? f.amountCents)}
                          </>
                        ) : (
                          money(f.amountCents)
                        )}
                        {f.note && <span className="muted" style={{ fontSize: '0.8rem' }}>· {f.note}</span>}
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          style={{ padding: '0 0.25rem' }}
                          aria-label={t('billing.editAmount')}
                          onClick={() => setOverrideForm({ feeId: f.feeId, amount: overridden ? ((f.overrideAmountCents ?? 0) / 100).toFixed(2) : '', note: f.note ?? '' })}
                        >
                          <Pencil size={12} />
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm" style={{ padding: '0 0.25rem' }} aria-label={t('billing.removeFee')} onClick={async () => { if (!window.confirm(t('billing.confirmRemoveFee', { name: f.feePlanName, student: g.name }))) return; await unassign.mutateAsync({ id: f.feeId }); await refresh(); }}>×</button>
                      </span>
                    );
                  })}
                  {available.length > 0 && (
                    <select className="input glass-inset" style={{ flex: '0 1 12rem' }} aria-label={g.fees.length ? t('billing.addFee') : t('billing.assignFee')} value="" onChange={async (e) => { if (e.target.value) { await assign.mutateAsync({ studentId, feePlanId: e.target.value }); await refresh(); } }}>
                      <option value="">{g.fees.length ? t('billing.addFee') : t('billing.assignFee')}</option>
                      {available.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.amountCents)}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {override && (
          <form className="inline-form glass-inset" onSubmit={saveOverride}>
            <label className="field" style={{ flex: '0 1 9rem' }}>
              <span className="label">{t('billing.overrideAmount')}</span>
              <input type="number" step="0.01" min="0" className="input glass-inset" value={override.amount} onChange={(e) => setOverrideForm({ ...override, amount: e.target.value })} placeholder={t('billing.planPrice')} autoFocus />
            </label>
            <label className="field">
              <span className="label">{t('billing.overrideNote')}</span>
              <input className="input glass-inset" value={override.note} onChange={(e) => setOverrideForm({ ...override, note: e.target.value })} maxLength={200} placeholder={t('billing.overrideNoteHint')} />
            </label>
            <button type="submit" className="btn btn--primary" disabled={setOverride.isPending}>{t('common.save')}</button>
            <button type="button" className="btn btn--ghost" onClick={() => setOverrideForm(null)}>{t('common.cancel')}</button>
            <p className="hint">{t('billing.overrideHint')}</p>
          </form>
        )}

        {/*
          A STANDING ARRANGEMENT — autopay for money that never touches Stripe (0.51.0-dev.15).

          A family who hands over cash every month, or sends a bank transfer: the office sets the channel
          and the day, and the app records it on that day instead of somebody keying it in twelve times a
          year. Per child, because a payment belongs to one child (§9).

          THE COPY SAYS WHAT IT ACTUALLY DOES, in the strongest terms the screen allows: it records the
          money whether or not it arrived. That was a deliberate choice over a confirm-first queue, so the
          panel has to be honest about the consequence rather than describing it as "automatic payments"
          and leaving the office to discover it. The amount is never typed here — it is whatever is owed on
          the day, which is what stops it minting credit — so the panel shows that figure live.
        */}
        {feeGroups.length > 0 && (
          <>
            <h3 className="label" style={{ marginBlockStart: '1.1rem', marginBlockEnd: '0.4rem' }}>
              {t('billing.standing')}
              <button type="button" className="btn btn--ghost btn--sm" style={{ marginInlineStart: '0.5rem' }} onClick={() => setStandingFor(standingFor ? null : feeGroups[0][0])}>
                {standingFor ? t('common.close') : t('common.show')}
              </button>
            </h3>
            {standingFor && (
              <div className="glass-inset" style={{ padding: '0.6rem 0.75rem' }}>
                {feeGroups.length > 1 && (
                  <label className="field" style={{ marginBlockEnd: '0.5rem', maxWidth: '16rem' }}>
                    <span className="label">{t('billing.forStudent')}</span>
                    <select className="input glass-inset" value={standingFor} onChange={(e) => setStandingFor(e.target.value)}>
                      {feeGroups.map(([id, g]) => <option key={id} value={id}>{g.name}</option>)}
                    </select>
                  </label>
                )}
                <p className="hint" style={{ marginBlockStart: 0 }}>{t('billing.standingIntro')}</p>
                {/* The warning, above the switch rather than under it — the same placement the processing-fee
                    panel uses for the same reason: it has to be read before the decision, not after. */}
                <div className="notice notice--warn" style={{ marginBlockEnd: '0.6rem' }}>{t('billing.standingWarn')}</div>
                {standing.data && (
                  <>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', marginBlockEnd: '0.6rem' }}>
                      <input
                        type="checkbox"
                        style={{ marginBlockStart: '0.2rem' }}
                        checked={standing.data.enabled}
                        onChange={(e) => void saveStanding({ enabled: e.target.checked })}
                        disabled={setStanding.isPending}
                      />
                      <span>{t('billing.standingOn')}</span>
                    </label>
                    <div className="inline-form glass-inset">
                      <label className="field" style={{ flex: '0 1 10rem' }}>
                        <span className="label">{t('billing.channel')}</span>
                        <select className="input glass-inset" value={standing.data.channel} onChange={(e) => void saveStanding({ channel: e.target.value })}>
                          {MANUAL_CHANNELS.map((c) => <option key={c} value={c}>{t(`billing.ch_${c}`)}</option>)}
                        </select>
                      </label>
                      <label className="field" style={{ flex: '0 1 8rem' }}>
                        <span className="label">{t('billing.standingDay')}</span>
                        <select className="input glass-inset" value={standing.data.dayOfMonth} onChange={(e) => void saveStanding({ dayOfMonth: Number(e.target.value) })}>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </label>
                      <label className="field" style={{ flex: '1 1 10rem' }}>
                        <span className="label">{t('billing.memo')}</span>
                        <input className="input glass-inset" value={standingMemo} onChange={(e) => setStandingMemo(e.target.value)} onBlur={() => void saveStanding({ memo: standingMemo })} maxLength={200} />
                      </label>
                    </div>
                    {/* The live figure, which is the whole safeguard made visible: no amount is stored, so
                        this is what the scheduler itself would record today. */}
                    <p className="hint">
                      {standing.data.wouldRecord > 0
                        ? t('billing.standingWould', { amount: money(standing.data.wouldRecord), on: formatDate(standing.data.runsOn, dateFormat) })
                        : t('billing.standingNothingOwed', { on: formatDate(standing.data.runsOn, dateFormat) })}
                    </p>
                    {standing.data.lastPeriod && <p className="hint">{t('billing.standingLast', { period: monthLabel(standing.data.lastPeriod) })}</p>}
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/*
          WHAT THE YEAR COMES TO — the question every enrollment conversation opens with, which the office
          was answering with a calculator. One child at a time, because the fees are per child and so is
          the answer a parent wants.

          IT IS A QUOTE AND THE COPY SAYS SO. A projected year is not a balance: every balance here is
          `invoiced − paid` (§9), and a family who leaves in March owes March. Nothing is written. An office
          that wants the year ON the account adds it as a charge deliberately — this is the figure they
          would use, not a number the app quietly turned into money.
        */}
        {feeGroups.length > 0 && (
          <>
            <h3 className="label" style={{ marginBlockStart: '1.1rem', marginBlockEnd: '0.4rem' }}>
              {t('billing.yearTotal')}
              <button type="button" className="btn btn--ghost btn--sm" style={{ marginInlineStart: '0.5rem' }} onClick={() => setYearFor(yearFor ? null : feeGroups[0][0])}>
                {yearFor ? t('common.close') : t('common.show')}
              </button>
            </h3>
            {yearFor && (
              <div className="glass-inset" style={{ padding: '0.6rem 0.75rem' }}>
                {feeGroups.length > 1 && (
                  <label className="field" style={{ marginBlockEnd: '0.5rem', maxWidth: '16rem' }}>
                    <span className="label">{t('billing.forStudent')}</span>
                    <select className="input glass-inset" value={yearFor} onChange={(e) => setYearFor(e.target.value)}>
                      {feeGroups.map(([id, g]) => <option key={id} value={id}>{g.name}</option>)}
                    </select>
                  </label>
                )}
                {!year.data ? (
                  <p className="muted" style={{ fontSize: '0.9rem', margin: 0 }}>{t('common.loading')}</p>
                ) : !year.data.year ? (
                  // Actionable, rather than a zero that looks like an answer.
                  <p className="muted" style={{ fontSize: '0.9rem', margin: 0 }}>{t('billing.yearTotalNoYear')}</p>
                ) : (
                  <>
                    <p className="hint" style={{ marginBlockStart: 0 }}>
                      {t(`billing.yearFrom_${year.data.fromSource}`, { year: year.data.year.label, months: year.data.monthsCounted })}
                    </p>
                    {/* A quote that is knowingly incomplete has to say so. A per-term plan cannot be
                        billed by this app yet (billing/yearTotal.ts), so it is left out of the figure —
                        and an office comparing this against the plans they configured would otherwise
                        just see a number that is too small, with nothing saying why. */}
                    {year.data.perTermExcluded > 0 && (
                      <p className="hint" style={{ color: 'var(--color-warning)' }}>
                        {t('billing.yearPerTermExcluded', { count: year.data.perTermExcluded })}
                      </p>
                    )}
                    <table className="data-table">
                      <tbody>
                        {year.data.lines.map((l) => (
                          <tr key={l.planId}>
                            <td>{l.label}</td>
                            <td className="muted">{t(`billing.cadence_${l.cadence}`)} × {l.timesFrom}</td>
                            <td className="tnum" style={{ textAlign: 'end' }}>{money(l.fromTotalCents)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={2}><strong>{t('billing.yearTotalWhole')}</strong></td>
                          <td className="tnum" style={{ textAlign: 'end' }}><strong>{money(year.data.fromTotalCents)}</strong></td>
                        </tr>
                        {/* The WHOLE year, only when it differs — i.e. when this child started mid-year and
                            the two figures are genuinely different numbers. Shown because an office is
                            sometimes asked both; omitted otherwise, because a second identical row reads
                            as a mistake rather than as context. */}
                        {year.data.fromTotalCents !== year.data.totalCents && (
                          <tr>
                            <td colSpan={2} className="muted">{t('billing.yearTotalAll', { months: year.data.year.months })}</td>
                            <td className="tnum muted" style={{ textAlign: 'end' }}>{money(year.data.totalCents)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    <p className="hint">{t('billing.yearTotalHint')}</p>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* One-off charges for this family's students */}
      <section className="section glass" style={{ padding: '1rem 1.1rem' }}>
        <div className="section-head"><h2>{t('billing.charges')}</h2></div>
        {chargeErr && <div className="notice notice--warn" style={{ marginBlockEnd: '0.6rem' }}>{chargeErr}</div>}
        {(chargesQ.data ?? []).length === 0 ? (
          <p className="muted" style={{ fontSize: '0.9rem' }}>{t('billing.noCharges')}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table cards-phone">
              <tbody>
                {chargesQ.data?.map((c) => (
                  <tr key={c.id}>
                    <td className="row-title">{c.fullName}</td>
                    <td data-label={t('billing.chargeLabel')}>{c.label}{c.note && <span className="muted"> · {c.note}</span>}</td>
                    <td data-label={t('billing.amount')} className={c.amountCents < 0 ? 'merit-total is-pos' : ''}>{money(c.amountCents)}</td>
                    <td data-label={t('billing.periodKey')}>{c.periodKey ? monthLabel(c.periodKey) : '—'}</td>
                    <td data-label={t('billing.status')}><span className={`chip ${c.status === 'invoiced' ? 'is-accent' : c.status === 'void' ? 'is-muted' : ''}`}>{t(`billing.cs_${c.status}`)}</span></td>
                    <td className="actions">
                      {c.status === 'pending' && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm is-danger"
                          disabled={chargeVoid.isPending}
                          onClick={async () => {
                            setChargeErr(null);
                            if (!window.confirm(t('billing.confirmVoidCharge', { label: c.label, amount: money(c.amountCents) }))) return;
                            try {
                              await chargeVoid.mutateAsync({ id: c.id });
                              await refresh();
                            } catch (err) {
                              setChargeErr((err as Error).message);
                            }
                          }}
                        >
                          {t('billing.voidCharge')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form className="inline-form glass-inset" onSubmit={addCharge}>
          <label className="field" style={{ minWidth: '9rem' }}>
            <span className="label">{t('billing.student')}</span>
            <select className="input glass-inset" value={charge.studentId} onChange={(e) => setCharge({ ...charge, studentId: e.target.value })}>
              <option value="">{t('billing.pickStudent')}</option>
              {feeGroups.map(([id, g]) => <option key={id} value={id}>{g.name}</option>)}
            </select>
          </label>
          <label className="field" style={{ minWidth: '9rem' }}>
            <span className="label">{t('billing.item')}</span>
            <select
              className="input glass-inset"
              value={charge.chargeItemId}
              onChange={(e) => {
                const it = (items.data ?? []).find((i) => i.id === e.target.value);
                setCharge({ ...charge, chargeItemId: e.target.value, amount: it ? (it.defaultAmountCents / 100).toFixed(2) : charge.amount });
              }}
            >
              <option value="">{t('billing.customCharge')}</option>
              {(items.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.name} · {money(i.defaultAmountCents)}</option>)}
            </select>
          </label>
          {!charge.chargeItemId && (
            <label className="field"><span className="label">{t('billing.chargeLabel')}</span><input className="input glass-inset" value={charge.label} onChange={(e) => setCharge({ ...charge, label: e.target.value })} maxLength={120} /></label>
          )}
          <label className="field" style={{ flex: '0 1 8rem' }}><span className="label">{t('billing.amount')}</span><input type="number" step="0.01" className="input glass-inset" value={charge.amount} onChange={(e) => setCharge({ ...charge, amount: e.target.value })} /></label>
          {/*
            WHEN it becomes payable (0.51.0-dev.10). "Bill it now" is the default and the common case: a
            book fee added in the middle of August used to wait for somebody to generate August's tuition,
            so the office had to bill the whole month early or tell the parent to wait. Now it becomes its
            own one-line bill, due today.

            A CREDIT cannot be billed on its own — its whole job is to reduce a bill — so a negative
            amount switches to the month picker and says why, rather than offering a choice the server
            would quietly override.
          */}
          <label className="field" style={{ flex: '0 1 12rem' }}>
            <span className="label">{t('billing.chargeWhen')}</span>
            <select
              className="input glass-inset"
              value={isCredit ? 'period' : charge.bill}
              disabled={isCredit}
              onChange={(e) => setCharge({ ...charge, bill: e.target.value as 'now' | 'period' })}
            >
              <option value="now">{t('billing.chargeWhen_now')}</option>
              <option value="period">{t('billing.chargeWhen_period')}</option>
            </select>
          </label>
          {/* The same month picker as the invoice form two clicks away, not a box wanting `2026-07`
              (components/InvoiceGenFields). Blank still means "the next invoice generated". Only asked
              for when it is what will actually be used. */}
          {(charge.bill === 'period' || isCredit) && (
            <PeriodMonthSelect id={`chg-${familyId}-period`} value={charge.periodKey} onChange={(v) => setCharge({ ...charge, periodKey: v })} />
          )}
          <label className="field"><span className="label">{t('billing.memo')}</span><input className="input glass-inset" value={charge.note} onChange={(e) => setCharge({ ...charge, note: e.target.value })} maxLength={200} /></label>
          <button type="submit" className="btn btn--primary" disabled={chargeAdd.isPending}>{t('billing.addCharge')}</button>
          {/* What the chosen option will actually do, then the standing caveat about credits and voiding.
              Said per choice rather than as one paragraph covering both: the old single hint described the
              period behavior as though it were the only one. */}
          <p className="hint">
            {isCredit ? t('billing.chargeWhenCreditHint') : charge.bill === 'now' ? t('billing.chargeWhenNowHint') : t('billing.chargeWhenPeriodHint')}
            {' '}
            {t('billing.chargeHint')}
          </p>
        </form>
      </section>

      {/* Invoices + generate */}
      <section className="section glass" style={{ padding: '1rem 1.1rem' }}>
        <div className="section-head"><h2>{t('billing.invoices')}</h2></div>
        {(billing.data?.invoices ?? []).length === 0 ? (
          <p className="muted" style={{ fontSize: '0.9rem' }}>{t('billing.noInvoices')}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table cards-phone">
              <thead><tr><th>{t('students.name')}</th><th>{t('billing.invoice')}</th><th>{t('billing.due')}</th><th>{t('billing.total')}</th><th>{t('billing.paid')}</th><th>{t('billing.status')}</th><th className="actions" /></tr></thead>
              <tbody>
                {billing.data?.invoices.map((i) => (
                  <Fragment key={i.id}>
                    <tr>
                      <td className="row-title">{nameOf(i.studentId)}</td>
                      <td data-label={t('billing.invoice')}>{i.label}</td>
                      <td data-label={t('billing.due')}>{formatDate(i.dueDate, dateFormat) || '—'}</td>
                      <td data-label={t('billing.total')}>{money(i.totalCents)}</td>
                      <td data-label={t('billing.paid')}>{money(i.paidCents)}</td>
                      <td data-label={t('billing.status')}><span className={`chip ${i.status === 'paid' ? 'is-accent' : 'is-muted'}`}>{t(`billing.st_${i.status}`)}</span></td>
                      <td className="actions">
                        {/* The bill as a document a family can be handed — one child, one period,
                            line by line, on the masjid's letterhead. Opens in a tab so the browser's
                            own Print dialog gives a real preview and a save-as-PDF. */}
                        <a className="btn btn--ghost btn--sm" href={printable(`/invoices/${i.id}`)} target="_blank" rel="noopener noreferrer" title={t('billing.printInvoiceHint')}>
                          <Printer size={14} /> {t('billing.printInvoice')}
                        </a>
                        {i.status !== 'void' && i.paidCents === 0 && <button type="button" className="btn btn--ghost btn--sm is-danger" onClick={async () => { if (!window.confirm(t('billing.confirmVoidInvoice', { label: i.label, amount: money(i.totalCents) }))) return; await voidInv.mutateAsync({ id: i.id }); await refresh(); }}>{t('billing.voidInvoice')}</button>}
                      </td>
                    </tr>
                    {/* The lines of that bill. Shown for every invoice with more than one, because a
                        parent asking "what is this $250?" is the question this answers — and it says
                        which line the money has covered, not just how much arrived. */}
                    {i.lines.length > 1 &&
                      i.lines.map((l) => (
                        <tr key={l.itemId} className="line-row">
                          <td />
                          <td className="row-title" colSpan={2} style={{ paddingInlineStart: '1.4rem' }}>
                            <span className={`chip ${l.kind === 'tuition' ? 'is-muted' : 'is-accent'}`}>{t(`billing.kind_${l.kind}`)}</span> {l.label}
                          </td>
                          <td data-label={t('billing.total')}>{money(l.amountCents)}</td>
                          <td data-label={t('billing.paid')}>{money(l.coveredCents)}</td>
                          <td className="muted" data-label={t('billing.status')}>{l.balanceCents === 0 ? t('billing.lineSettled') : t('billing.lineOwing', { amount: money(l.balanceCents) })}</td>
                          <td />
                        </tr>
                      ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* The same month picker and tagged label as the whole-school run (components/InvoiceGenFields).
            This form used to be two free-text boxes that had to agree with each other. */}
        <form className="inline-form glass-inset" onSubmit={doGenerate}>
          <InvoiceGenFields gen={gen} setGen={setGen} idPrefix={`fam-${familyId}`} />
          <button type="submit" className="btn btn--primary" disabled={generate.isPending || !genReady}>{t('billing.generate')}</button>
        </form>
      </section>

      {/* Record payment — against ONE child, because that is how the money arrives: "Yusuf brought
          cash for April". It lands in his balance and his own bills absorb it oldest-first. */}
      <section className="section glass" style={{ padding: '1rem 1.1rem' }}>
        <div className="section-head"><h2>{t('billing.recordPayment')}</h2></div>
        <form className="inline-form glass-inset" onSubmit={doPay} style={{ marginBlockStart: 0 }}>
          <label className="field" style={{ flex: '1 1 11rem' }}><span className="label">{t('billing.forStudent')}</span>
            <select className="input glass-inset" value={payment.studentId} onChange={(e) => setPayment({ ...payment, studentId: e.target.value })} required>
              <option value="">{t('billing.chooseStudent')}</option>
              {(billing.data?.students ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}{s.balance.owedCents > 0 ? ` — ${money(s.balance.owedCents)} ${t('billing.owed')}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ flex: '0 1 8rem' }}><span className="label">{t('billing.amount')}</span><input type="number" step="0.01" min="0" className="input glass-inset" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} /></label>
          <label className="field" style={{ flex: '0 1 8rem' }}><span className="label">{t('billing.channel')}</span>
            <select className="input glass-inset" value={payment.channel} onChange={(e) => setPayment({ ...payment, channel: e.target.value as ManualChannel })}>
              {MANUAL_CHANNELS.map((c) => <option key={c} value={c}>{t(`billing.ch_${c}`)}</option>)}
            </select>
          </label>
          <label className="field" style={{ flex: '0 1 10rem' }}><span className="label">{t('billing.date')}</span><input type="date" className="input glass-inset" value={payDate} onChange={(e) => setPayment({ ...payment, occurredAt: e.target.value })} /></label>
          <label className="field"><span className="label">{t('billing.memo')}</span><input className="input glass-inset" value={payment.memo} onChange={(e) => setPayment({ ...payment, memo: e.target.value })} /></label>
          <button type="submit" className="btn btn--primary" disabled={pay.isPending || !payment.studentId || !parseCents(payment.amount) || !payDate}>{t('billing.record')}</button>
          <p className="hint">{t('billing.recordHint')}</p>
        </form>

        {(billing.data?.payments ?? []).length > 0 && (
          <div style={{ overflowX: 'auto', marginBlockStart: '0.75rem' }}>
            <table className="data-table cards-phone">
              <thead>
                <tr>
                  <th>{t('students.name')}</th>
                  <th>{t('billing.amount')}</th>
                  {/* WHAT the money was for (0.48.0). The ledger said how it arrived and when, which on a
                      monthly plan is a column of identical amounts — so "which bill did that clear?" was
                      unanswerable from the one screen the office has open when it is asked. */}
                  <th>{t('billing.paidFor')}</th>
                  <th>{t('billing.channel')}</th>
                  <th>{t('billing.date')}</th>
                  <th>{t('billing.memo')}</th>
                  {/* WHO took the money. A cash payment is the one kind nobody else can verify, so the
                      name of the person who wrote it down is part of the record — and it is what a
                      volunteer finance manager needs when a figure is queried a month later. */}
                  <th>{t('billing.recordedBy')}</th>
                  <th className="actions" />
                </tr>
              </thead>
              <tbody>
                {billing.data?.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="row-title">{nameOf(p.studentId)}</td>
                    <td data-label={t('billing.amount')} className={p.amountCents < 0 ? 'merit-total is-neg' : 'merit-total is-pos'}>{money(p.amountCents)}</td>
                    <td data-label={t('billing.paidFor')}>
                      {p.paidFor.labels.length > 0
                        ? `${p.paidFor.labels.join(' · ')}${p.paidFor.more > 0 ? ` · ${t('refund.andMore', { count: p.paidFor.more })}` : ''}`
                        : /* Allocated to nothing: paid before any bill existed, sitting as credit. A blank
                             cell here reads as missing data rather than as money in hand. */
                          <span className="muted">{p.reversalOf ? t('billing.paidForReversal') : p.amountCents < 0 ? '—' : t('refund.paidAhead')}</span>}
                    </td>
                    <td data-label={t('billing.channel')}>{t(`billing.ch_${p.channel}`, p.channel)}</td>
                    <td data-label={t('billing.date')}>{formatDate(p.occurredOn, dateFormat)}</td>
                    <td className="muted" data-label={t('billing.memo')}>{p.memo ?? ''}</td>
                    {/*
                        WHO TOOK THE MONEY — a person, or nobody.
                        A card or kiosk payment records itself, so there is no person to name. It used to
                        print `recorded_by_name` regardless, which for those rows is the channel word
                        ('portal', 'autopay') — telling the office nothing the Channel column had not
                        already said, and never showing the "Automatic" label written for exactly this.
                        Keyed on whether the channel is one a PERSON can record, so the standing
                        arrangement (a manual channel, stamped 'Standing arrangement') still names itself.
                    */}
                    <td className="muted" data-label={t('billing.recordedBy')}>{MANUAL_CHANNELS.includes(p.channel as ManualChannel) && p.by ? p.by : t('billing.recordedAuto')}</td>
                    {/* Reverse is a LEDGER-ONLY action, so it is offered only where that is the whole
                        story. A card payment's money is at Stripe: reversing it here would re-open the
                        bill while the family stayed charged, and would then block the real refund. The
                        server refuses it either way; this stops the office being offered it. */}
                    <td className="actions">{p.amountCents > 0 && !p.reversalOf && (p.byCard
                      ? <span className="hint">{t('billing.reverseCard')}</span>
                      : <button type="button" className="btn btn--ghost btn--sm is-danger" onClick={async () => { if (!window.confirm(t('billing.confirmReverse', { amount: money(p.amountCents), name: nameOf(p.studentId) }) + (billing.data?.autopay?.enabled ? `\n\n${t('billing.confirmReverseAutopay')}` : ''))) return; await reverse.mutateAsync({ paymentId: p.id }); await refresh(); }}>{t('billing.reverse')}</button>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* No discount section: a household discount had nowhere honest to sit once each child gets
          their own bill. A reduced rate is now the per-student amount on the fee assignment above,
          which is also where it shows up on the invoice the parent actually receives. */}
    </div>
  );
}
