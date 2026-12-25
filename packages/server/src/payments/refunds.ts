// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Refunds (0.48.0) — giving money back, whichever way it arrived.
 *
 * WHAT WAS THERE BEFORE, AND WHY IT WAS NOT ENOUGH. `ledger.reversePayment` writes the mirror rows that
 * undo a payment on the ledger, and a "Reverse" button inside a household's record called it. For cash
 * that is the whole job. For a CARD it was a half-truth: the office pressed Reverse, the balance went back
 * up, the parent's money stayed with Stripe, and nothing in the app ever said so. This module is the other
 * half — the money actually leaves the masjid's Stripe account — and it is the only place that should be
 * used from now on, because it does both halves in the right order.
 *
 * A TRANSACTION IS THE UNIT, NOT A ROW. One card charge covering three children is THREE `payments` rows,
 * keyed `${idempotencyKey}:${studentId}` (§9), because bills are per child. Refunding one of those rows
 * while asking Stripe for the whole charge would put the ledger and Stripe permanently out of step. So
 * everything here groups by the Stripe PaymentIntent where there is one, and refunds the group.
 *
 * ORDER MATTERS, AND SO DOES WHICH FAILURE IS SURVIVABLE:
 *   1. Stripe first. If the refund is refused, nothing is written — the ledger keeps saying the money is
 *      here, which is true.
 *   2. Then the ledger reversals. If one of those throws after Stripe succeeded, the money HAS gone and
 *      the log says so loudly; `reversePayment` is idempotent, so pressing Refund again finishes the job
 *      rather than refunding twice.
 * The reverse order — ledger first — would mean a refused card refund leaving the office believing a
 * family had been paid back.
 *
 * FULL REFUNDS ONLY, on purpose. Every mirror row `reversePayment` writes is derived from the original's
 * own allocations, line for line, which is what keeps a reversed directed payment from leaving its line
 * looking settled. A partial refund has no such derivation — it would need new money math in a second
 * place, and §16 keeps money math in one. The office's tool for giving part of it back is a credit on the
 * next bill (a negative charge), which is already there and already tested.
 *
 * MONEY ALSO LEAVES FROM STRIPE'S SIDE: somebody refunds in the Stripe dashboard, or a bank takes a
 * payment back in a dispute. `recordStripeReturns` finds those on the daily reconciliation, so the ledger
 * does not go on saying the masjid has money it gave back.
 */
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { auditLog, autopayEnrollments, payments, students as students_ } from '../db/schema';
import { reversePayment } from '../billing/ledger';
import { paidForByPayment } from '../billing/paidFor';
import { formatMoney } from '../db/money';
import { getCurrency, getSetting, setSetting, SETTING_KEYS } from '../settings';
import { storedDay } from '../settings/dates';
import { alertStaff } from '../alerts';
import { audit } from '../audit';
import { sendRefund } from '../mail/notify';
import { pauseAutopay } from './autopay';
import { hasHeldTuition, tuitionAccounts, type TuitionAccount } from './stripe';
import { perAccountKey } from './inFlight';
import { makeLog } from '../logger';

const log = makeLog('refunds');

/** The same shape `ledger.ts` uses — declared here rather than widening its export for one caller. */
type Actor = { userId: string | null; role: string; name: string | null };

/** How money can be sent back for a given transaction. */
export type RefundRoute =
  /** It came through Stripe: the refund is automatic and the parent gets it back the way they paid. */
  | 'stripe'
  /** Cash, a check, a bank transfer: the ledger can be put right, but a person has to hand the money over.
   *  Saying which of the two it is, up front, is the whole point of the split. (A balance carried forward
   *  is neither — it is not refundable at all; see NON_REFUNDABLE_CHANNELS.) */
  | 'manual';

export interface RefundableTx {
  /** The group: a Stripe PaymentIntent id when there is one, otherwise the single payment's id. */
  key: string;
  channel: string;
  occurredAt: Date;
  /** The day it happened, on the school's calendar (`YYYY-MM-DD`). */
  occurredOn: string;
  /** The total across every child the transaction covered. */
  amountCents: number;
  route: RefundRoute;
  /** Autopay is on for this household, so the re-opened bill would be charged again. */
  autopayOn: boolean;
  /** Already reversed — the button is spent, and the row says so rather than disappearing. */
  refunded: boolean;
  memo: string | null;
  /** Who took it, when a person did. */
  recordedByName: string | null;
  /**
   * WHAT it paid — the bills or lines it settled, derived from its allocations (billing/paidFor.ts).
   *
   * "$400 · Card · 5 Jul" told an office how the money arrived and left them to work out which bill it
   * cleared, which on a monthly plan is a column of identical amounts. Refunding the wrong one of those is
   * exactly the mistake this list must not make easy.
   */
  paidFor: { labels: string[]; more: number; advance: boolean };
  /** One entry per child, because that is how the money landed. */
  parts: { paymentId: string; studentId: string; studentName: string; amountCents: number }[];
}

const piOf = (externalRef: Record<string, unknown> | null): string | null => {
  const v = externalRef?.stripePaymentIntentId;
  return typeof v === 'string' && v ? v : null;
};

/**
 * "Did this money come through Stripe?" — the ONE place that question is answered, for refunds AND for
 * the plain ledger reversal that must refuse to touch such a payment (`trpc/billing.ts`).
 *
 * It is the PaymentIntent that decides, not the channel name: reconciliation records a kiosk payment
 * with the same externalRef the kiosk would have sent, and a future channel could be either. Anything
 * carrying a PI can only be given back at Stripe, because that is where the money is.
 */
export function isStripePayment(paymentId: string): boolean {
  const row = db.select({ externalRef: payments.externalRef }).from(payments).where(eq(payments.id, paymentId)).get();
  return !!row && piOf(row.externalRef as Record<string, unknown> | null) !== null;
}

/**
 * A CARRY-IN IS NOT A PAYMENT ANYBODY CAN GIVE BACK (0.48.0).
 *
 * `carry_in` rows are the mid-year go-live artifact: when a madrasah adopts this app in February, what each
 * family had ALREADY paid is recorded once as a dated row so the derived balance starts from the truth
 * (§9). No money ever reached the masjid through this app for them — it arrived months earlier, in cash, in
 * a book somebody else kept. There is nothing to send back, and "refunding" one would only reverse an
 * accounting fact and re-open arrears the family does not owe.
 *
 * So it is refused in the ENGINE, not merely hidden from the list: a screen can be stale, bookmarked, or
 * simply wrong about what it is showing, and this is money.
 *
 * Getting a carry-in wrong is a real thing that happens — it is fixed by re-running the go-live step, which
 * is what owns those rows, not by a refund.
 */
const NON_REFUNDABLE_CHANNELS = new Set(['carry_in']);

/**
 * Recent transactions, newest first, grouped as above.
 *
 * `limit` counts TRANSACTIONS, so a page of twenty is twenty things the office can act on rather than
 * twenty rows that might be seven charges. It over-reads the payment rows to fill that, which is why the
 * query limit is separate and larger.
 */
export function refundableTransactions(opts: { limit?: number; query?: string } = {}): RefundableTx[] {
  const limit = Math.min(200, Math.max(1, opts.limit ?? 25));
  const needle = (opts.query ?? '').trim().toLowerCase();

  const rows = db
    .select({
      id: payments.id,
      studentId: payments.studentId,
      amountCents: payments.amountCents,
      channel: payments.channel,
      occurredAt: payments.occurredAt,
      memo: payments.memo,
      externalRef: payments.externalRef,
      reversalOf: payments.reversalOf,
      recordedByName: payments.recordedByName,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .orderBy(desc(payments.occurredAt), desc(payments.createdAt))
    .limit(limit * 20)
    .all();

  // Which originals already have their mirror. Read once for the whole page rather than per row.
  const reversedIds = new Set(
    db.select({ reversalOf: payments.reversalOf }).from(payments).where(inArray(payments.reversalOf, rows.map((r) => r.id))).all()
      .map((r) => r.reversalOf)
      .filter((v): v is string => !!v),
  );
  const nameById = new Map(
    db.select({ id: students_.id, fullName: students_.fullName }).from(students_).where(inArray(students_.id, [...new Set(rows.map((r) => r.studentId))])).all()
      .map((s) => [s.id, s.fullName]),
  );
  const onAutopay = new Set(
    db.select({ id: students_.id }).from(students_).innerJoin(autopayEnrollments, eq(autopayEnrollments.familyId, students_.familyId)).where(eq(autopayEnrollments.enabled, true)).all()
      .map((s) => s.id),
  );

  // What each payment settled, for the whole page in one go rather than per row.
  const forWhat = paidForByPayment(db, rows.filter((r) => !r.reversalOf).map((r) => r.id));

  const groups = new Map<string, RefundableTx>();
  for (const r of rows) {
    // Mirror rows are not transactions anybody refunds; they ARE the refund.
    if (r.reversalOf) continue;
    // Nor is a balance carried forward from before this app — see NON_REFUNDABLE_CHANNELS.
    if (NON_REFUNDABLE_CHANNELS.has(r.channel)) continue;
    const pi = piOf(r.externalRef);
    const key = pi ?? r.id;
    const name = nameById.get(r.studentId) ?? '';
    if (needle && !`${name} ${r.channel} ${r.memo ?? ''} ${pi ?? ''}`.toLowerCase().includes(needle)) continue;

    const mine = forWhat.get(r.id);
    const g = groups.get(key);
    if (g) {
      g.amountCents += r.amountCents;
      g.parts.push({ paymentId: r.id, studentId: r.studentId, studentName: name, amountCents: r.amountCents });
      // A charge across siblings usually settles the same-named bill for each of them ("Tuition — Jul
      // 2026" twice), so the labels are merged and de-duplicated rather than repeated per child.
      if (mine) {
        for (const l of mine.labels) if (!g.paidFor.labels.includes(l)) g.paidFor.labels.push(l);
        g.paidFor.more += mine.more;
        g.paidFor.advance = g.paidFor.advance && mine.advance;
      }
      // A group counts as refunded only when EVERY row in it has been reversed — a half-reversed group is
      // still refundable, and pressing Refund finishes it.
      g.refunded = g.refunded && reversedIds.has(r.id);
    } else {
      groups.set(key, {
        key,
        channel: r.channel,
        occurredAt: r.occurredAt,
        occurredOn: storedDay(r.occurredAt),
        amountCents: r.amountCents,
        /**
         * WHAT THIS PAYMENT IS, not what we can do about it this minute (0.48.0).
         *
         * It used to read `pi && stripeReady()`, so a momentary loss of the Stripe keys (they are fetched
         * from the platform, §13.1) relabeled every card payment as a manual one — and `manual` is the
         * row that tells the office "the money still has to be handed back". Two volunteers and a cash box
         * later, Stripe reconnects and refunds the card too. The route is a property of how the money
         * ARRIVED and never changes; whether a card refund can be sent right now is a separate fact, and
         * `refundable` reports it separately so the screen can say so and disable the button.
         */
        route: pi ? 'stripe' : 'manual',
        // The group is one household's, so its first child answers for all of them.
        autopayOn: onAutopay.has(r.studentId),
        refunded: reversedIds.has(r.id),
        memo: r.memo,
        recordedByName: r.recordedByName,
        // Copied rather than shared: siblings' labels are merged into this object above.
        paidFor: { labels: [...(mine?.labels ?? [])], more: mine?.more ?? 0, advance: mine?.advance ?? true },
        parts: [{ paymentId: r.id, studentId: r.studentId, studentName: name, amountCents: r.amountCents }],
      });
    }
  }
  return [...groups.values()].slice(0, limit);
}

/**
 * Every live payment row of one transaction.
 *
 * Found by IDEMPOTENCY KEY rather than by scanning: §9 fixes that key as the Stripe PaymentIntent id for
 * every channel, and `recordSplit` suffixes `:studentId` when one charge fans out over several children.
 * So one prefix match on a unique-indexed column finds the whole group, where filtering the JSON
 * `externalRef` in JavaScript would mean reading every payment the madrasah has ever taken.
 *
 * Prefix-matched with `substr`, NOT `LIKE key || ':%'` — the same reason `ledger.recordedSplit` and the
 * Fabric `check` method give: `_` is a LIKE wildcard and Stripe ids are full of them (`pi_3Pabc…`), so a
 * LIKE pattern needs an ESCAPE clause to even be correct. The `externalRef` filter below already caught
 * anything a loose pattern let through, but a query that is only correct because of a later filter is one
 * refactor away from being wrong, and this is the refund path.
 */
function rowsOf(key: string) {
  const direct = db.select().from(payments).where(eq(payments.id, key)).get();
  // A single manual payment is identified by its own row id; there is no group to gather.
  if (direct && !piOf(direct.externalRef)) return [direct];

  const group = db
    .select()
    .from(payments)
    .where(sql`${payments.idempotencyKey} = ${key} OR substr(${payments.idempotencyKey}, 1, ${key.length + 1}) = ${`${key}:`}`)
    .all()
    .filter((p) => !p.reversalOf && piOf(p.externalRef) === key);
  if (group.length) return group;
  return direct ? [direct] : [];
}

export interface RefundResult {
  route: RefundRoute;
  /** Cents actually reversed on the ledger this time round. */
  amountCents: number;
  /** Rows reversed, one per child. */
  reversed: number;
  /** Set when Stripe sent the money back; `pending` for a bank refund, which takes days. */
  stripeRefundId: string | null;
  stripeStatus: string | null;
  alreadyDone: boolean;
  /**
   * WHO and WHAT, for the alert the office receives.
   *
   * Captured BEFORE the reversal, which is the ordering that matters: `reversePayment` mirrors the
   * allocations and then reallocates the student's remaining money, so reading "what did this pay for"
   * afterwards would describe the world after the refund rather than what was given back.
   *
   * Only the app's own email may use these — §14 keeps a household out of the webhook and the platform
   * alert channel, so the router puts them in `text` and never in `publicText`.
   */
  students: string[];
  labels: string[];
  /** The households the money went back to, so the caller can tell them (0.50.0). Usually one — a card
   *  charge covering several children is still one adult's card. Read with the names above, and for the
   *  same reason: before the reversal, while the allocations still describe what was given back. */
  familyIds: string[];
}

type StripeApi = TuitionAccount['stripe'];
const idOf = (v: string | { id: string } | null | undefined): string | null => (typeof v === 'string' ? v : (v?.id ?? null));

/**
 * Does the masjid still have this payment? `false` when it was already refunded at Stripe or lost in a
 * dispute, `null` when this Stripe account has never heard of it.
 */
async function stillHeld(stripe: StripeApi, pi: string): Promise<boolean | null> {
  let charge: import('stripe').Stripe.Charge | null;
  try {
    const intent = await stripe.paymentIntents.retrieve(pi, { expand: ['latest_charge'] });
    charge = intent.latest_charge as import('stripe').Stripe.Charge | null;
  } catch (e) {
    if ((e as { code?: string }).code === 'resource_missing') return null;
    throw e;
  }
  if (charge?.refunded) return false;
  if (charge?.disputed) {
    const status = (await stripe.disputes.list({ payment_intent: pi, limit: 1 })).data[0]?.status;
    if (status === 'lost') return false;
    // Stripe refuses a refund mid-dispute. A `warning_…` is only a question from the bank, and can be refunded.
    if (status === 'needs_response' || status === 'under_review') throw new Error('stripe_disputed');
  }
  return true;
}

/**
 * The account that TOOK a payment, and whether it still has the money. Null when no account in the vault knows
 * the payment. The account written on the payment is asked first, but Stripe is what decides: the kiosk and
 * the donation site fill that field in themselves.
 */
async function findCharge(pi: string, hint: unknown): Promise<{ stripe: StripeApi; held: boolean } | null> {
  const { accounts, complete } = await tuitionAccounts();
  // Refusing is the honest answer: the ledger must not say a card was refunded while the charge is
  // still with Stripe. It is a temporary condition (keys come from the platform, §13.1).
  if (!accounts.length) throw new Error('card_refunds_unavailable');
  let failed: unknown = null;
  for (const a of [...accounts].sort((x, y) => Number(y.accountId === hint) - Number(x.accountId === hint))) {
    try {
      const held = await stillHeld(a.stripe, pi);
      if (held !== null) return { stripe: a.stripe, held };
    } catch (e) {
      if ((e as Error).message === 'stripe_disputed') throw e;
      // Another account may still know it. If none does, "we could not ask" must not read as "not ours".
      if (a.primary || hasHeldTuition(a.accountId)) failed ??= e;
    }
  }
  if (failed) throw failed;
  if (!complete) throw new Error('card_refunds_unavailable');
  return null;
}

/**
 * Give a whole transaction back.
 *
 * Idempotent at both ends: Stripe by request key, the ledger because `reversePayment` returns the existing
 * mirror rather than writing a second one. Pressing Refund twice refunds once.
 *
 * `alreadyReturned`: the money went back without this app, so only the ledger is put right. `'office'` is
 * somebody saying so, checked against Stripe where possible; `'stripe'` is Stripe itself having told us.
 */
export async function refundTransaction(key: string, actor: Actor, opts: { alreadyReturned?: 'office' | 'stripe' } = {}): Promise<RefundResult> {
  const rows = rowsOf(key);
  if (!rows.length) throw new Error('payment not found');
  if (rows.some((r) => r.amountCents <= 0)) throw new Error('that is not a payment');
  // Refused here as well as filtered out of the list: a stale screen must not be able to reverse a
  // carried-forward balance (see NON_REFUNDABLE_CHANNELS).
  if (rows.some((r) => NON_REFUNDABLE_CHANNELS.has(r.channel))) throw new Error('not_refundable_carry_in');

  const pi = piOf(rows[0].externalRef);
  const alreadyReversed = new Set(
    db.select({ reversalOf: payments.reversalOf }).from(payments).where(inArray(payments.reversalOf, rows.map((r) => r.id))).all()
      .map((r) => r.reversalOf)
      .filter((v): v is string => !!v),
  );
  const outstanding = rows.filter((r) => !alreadyReversed.has(r.id));
  if (!outstanding.length) {
    return { route: pi ? 'stripe' : 'manual', amountCents: 0, reversed: 0, stripeRefundId: null, stripeStatus: null, alreadyDone: true, students: [], labels: [], familyIds: [] };
  }

  // Who and what, read BEFORE anything is reversed — see RefundResult. Best-effort: a missing name or an
  // unreadable allocation must not stop a refund, it only makes the alert less specific.
  const studentRows = db
    .select({ fullName: students_.fullName, familyId: students_.familyId })
    .from(students_)
    .where(inArray(students_.id, [...new Set(outstanding.map((r) => r.studentId))]))
    .all();
  const students = studentRows.map((s) => s.fullName);
  const familyIds = [...new Set(studentRows.map((s) => s.familyId))];
  const forWhat = paidForByPayment(db, outstanding.map((r) => r.id));
  const labels = [...new Set([...forWhat.values()].flatMap((v) => v.labels))];

  let stripeRefundId: string | null = null;
  let stripeStatus: string | null = null;
  let route: RefundRoute = 'manual';

  if (pi) {
    route = 'stripe';
    const found = opts.alreadyReturned === 'stripe' ? null : await findCharge(pi, (rows[0].externalRef as Record<string, unknown> | null)?.stripeAccountId);
    if (found?.held && opts.alreadyReturned) throw new Error('stripe_still_held');
    if (!found && !opts.alreadyReturned) throw new Error('stripe_other_account');
    if (found?.held) {
      // The whole charge, not a per-child slice — see the header. The idempotency key is derived from the
      // PaymentIntent, so a double press (or a retry after a timeout) cannot refund twice.
      const refund = await found.stripe.refunds.create({ payment_intent: pi }, { idempotencyKey: `students-refund:${pi}` });
      stripeRefundId = refund.id;
      stripeStatus = refund.status ?? null;
      if (refund.status === 'failed' || refund.status === 'canceled') {
        throw new Error(`refund_${refund.status}`);
      }
    } else {
      stripeStatus = 'already_returned';
    }
  }

  // Stripe has paid it back (or there was nothing to pay back). Now the ledger. A throw here leaves money
  // out and the ledger behind — logged loudly, and fixed by pressing Refund again, which reverses only
  // what is still outstanding.
  let reversed = 0;
  let amountCents = 0;
  for (const r of outstanding) {
    try {
      reversePayment(r.id, actor);
      reversed++;
      amountCents += r.amountCents;
    } catch (e) {
      log.error('refunded at Stripe but the ledger reversal failed — press Refund again to finish', {
        paymentId: r.id,
        stripeRefundId,
        error: (e as Error).message,
      });
      throw e;
    }
  }
  // Ids and counts only — never the names or the bill labels gathered above (§14: no PII in logs).
  log.info('refund recorded', { key, route, reversed, stripeRefundId, stripeStatus });
  return { route, amountCents, reversed, stripeRefundId, stripeStatus, alreadyDone: false, students, labels, familyIds };
}

/** How far back to look each time. A dispute can take months to be decided. */
const RETURNS_LOOKBACK_SEC = 180 * 24 * 60 * 60;
const STRIPE_ACTOR: Actor = { userId: null, role: 'system', name: 'Stripe' };

/** Has the office already been told about this refund or dispute? The audit trail is the memory. */
const alreadyNoted = (action: string, id: string): boolean =>
  !!db.select({ id: auditLog.id }).from(auditLog).where(and(eq(auditLog.action, action), eq(auditLog.entityId, id))).get();

/**
 * Record money given back at STRIPE rather than in this app: a refund made in the dashboard, or a dispute
 * the bank decided against the masjid. Called by every reconciliation; returns how many were reversed.
 *
 * All of it back reverses the payment here, as pressing Refund would, and turns autopay off so the
 * re-opened bill is not charged the next morning. PART of it back only alerts: see the header on why a
 * partial refund has no ledger entry, and a charge added by hand is the office's tool for it.
 *
 * Starts from the first time it runs on an account. Reversing a year of old refunds on the morning of an update would
 * re-open bills an office settled another way long ago.
 */
export async function recordStripeReturns(account: TuitionAccount): Promise<number> {
  const { stripe } = account;
  const nowSec = Math.floor(Date.now() / 1000);
  const fromKey = perAccountKey(SETTING_KEYS.stripeReturnsFrom, account);
  const from = Number(getSetting(fromKey));
  if (!from) {
    setSetting(fromKey, String(nowSec));
    return 0;
  }
  const created = { gte: Math.max(from, nowSec - RETURNS_LOOKBACK_SEC) };
  let reversed = 0;

  for await (const r of stripe.refunds.list({ created, limit: 100, expand: ['data.charge'] })) {
    if (r.status === 'failed' || r.status === 'canceled') continue;
    const back = (r.charge as import('stripe').Stripe.Charge | null)?.amount_refunded ?? r.amount;
    if (await noteReturn({ kind: 'refund', id: r.id, pi: idOf(r.payment_intent), amountCents: r.amount, totalBackCents: back })) reversed++;
  }
  for await (const d of stripe.disputes.list({ created, limit: 100 })) {
    if (d.status === 'won' || d.status === 'warning_closed') continue;
    const pi = idOf(d.payment_intent);
    if (d.status === 'lost') {
      if (await noteReturn({ kind: 'dispute', id: d.id, pi, amountCents: d.amount, totalBackCents: d.amount })) reversed++;
      continue;
    }
    const rows = pi ? liveRows(pi) : [];
    if (!rows.length || alreadyNoted('payment.dispute_opened', d.id)) continue;
    audit(STRIPE_ACTOR, 'payment.dispute_opened', { entity: 'payment', entityId: d.id, detail: { paymentIntentId: pi, amountCents: d.amount } });
    const amount = formatMoney(d.amount, getCurrency());
    void alertStaff('payment-refunded', {
      title: 'A family’s bank is questioning a payment',
      text: `The bank is questioning a payment of ${amount} for ${namesOf(rows).join(', ')}. Answer it in your Stripe dashboard before the deadline shown there. Nothing has changed in the app yet. If the bank takes the money back, the bill will open again here.`,
      publicText: `A tuition payment of ${amount} is being questioned by the payer’s bank. Answer it in your Stripe dashboard.`,
    });
  }
  return reversed;
}

/** The rows of a Stripe payment nobody has reversed yet. */
function liveRows(pi: string) {
  const rows = rowsOf(pi);
  if (!rows.length) return [];
  const done = new Set(db.select({ of: payments.reversalOf }).from(payments).where(inArray(payments.reversalOf, rows.map((r) => r.id))).all().map((r) => r.of));
  return rows.filter((r) => !done.has(r.id));
}

function namesOf(rows: { studentId: string }[]): string[] {
  return db.select({ fullName: students_.fullName }).from(students_).where(inArray(students_.id, [...new Set(rows.map((r) => r.studentId))])).all().map((s) => s.fullName);
}

/** One refund or lost dispute. True when it was all of the tuition and the payment is now reversed here. */
async function noteReturn(ret: { kind: 'refund' | 'dispute'; id: string; pi: string | null; amountCents: number; totalBackCents: number }): Promise<boolean> {
  if (!ret.pi) return false;
  // Nothing live: not a payment of ours, or refunded from this app already.
  const rows = liveRows(ret.pi);
  if (!rows.length) return false;
  const how = ret.kind === 'refund' ? 'refunded in Stripe' : 'taken back by the bank after a dispute';

  // Against the TUITION, not the card total: a refund that keeps only the processing fee is a whole one.
  if (ret.totalBackCents < rows.reduce((sum, r) => sum + r.amountCents, 0)) {
    if (alreadyNoted('payment.partial_return', ret.id)) return false;
    audit(STRIPE_ACTOR, 'payment.partial_return', { entity: 'payment', entityId: ret.id, detail: { paymentIntentId: ret.pi, amountCents: ret.amountCents } });
    const amount = formatMoney(ret.amountCents, getCurrency());
    void alertStaff('payment-refunded', {
      title: `Part of a payment (${amount}) was ${how}`,
      text: `${amount} of a payment for ${namesOf(rows).join(', ')} was ${how}. The app cannot record part of a payment coming back, so the bill still shows as paid. If the family owes that ${amount} again, add it as a one-time charge on the student’s billing record.`,
      publicText: `Part of a tuition payment (${amount}) was ${how}. Open the app to see what to do.`,
    });
    return false;
  }

  let r: RefundResult;
  try {
    r = await refundTransaction(ret.pi, STRIPE_ACTOR, { alreadyReturned: 'stripe' });
  } catch (e) {
    log.error('money went back at Stripe but the ledger could not be put right — will retry next pass', { id: ret.id, error: (e as Error).message });
    return false;
  }
  const paused = pauseAutopay(r.familyIds, STRIPE_ACTOR);
  audit(STRIPE_ACTOR, 'payment.refund', { entity: 'payment', entityId: ret.pi, detail: { via: ret.kind, stripeId: ret.id, amountCents: r.amountCents, reversed: r.reversed, autopayPaused: paused.length } });
  const amount = formatMoney(r.amountCents, getCurrency());
  void alertStaff('payment-refunded', {
    title: `A payment of ${amount} was ${how}`,
    text: `${amount} for ${r.students.join(', ')} was ${how}, so the bill is open again.${paused.length ? ' Autopay was turned off so it is not charged again. The parent can turn it back on.' : ''} If they do not owe it, void the bill.`,
    publicText: `A tuition payment of ${amount} was ${how}.`,
  });
  if (ret.kind === 'refund') for (const familyId of r.familyIds) void sendRefund(familyId, amount);
  return true;
}
