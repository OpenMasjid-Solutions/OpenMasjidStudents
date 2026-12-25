// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * "Is this family already paying?" — the ONE answer, asked before the portal or autopay starts a charge.
 *
 * A bank payment takes days to settle, and until it does nothing is in the ledger: the bill still reads as
 * owed. Without this, the parent (or the 06:00 autopay run) could pay the same bill a second time.
 */
import { and, eq } from 'drizzle-orm';
import { db } from '../db';
import { autopayRuns, families } from '../db/schema';
import { deleteSetting, getSetting, setSetting, SETTING_KEYS } from '../settings';
import { recordedSplit } from '../billing/ledger';
import { hasHeldTuition, tuitionAccounts, type TuitionAccount } from './stripe';
import { netOfIntent } from './fees';

/** The parts of a PaymentIntent this reads. Declared here so only payments/stripe.ts imports the SDK (§16). */
type IntentLike = { status: string; next_action?: { type?: string } | null };

/** How far back to look. A bank payment settles, or its verification lapses, well inside this. */
const LOOKBACK_SEC = 30 * 24 * 60 * 60;
/** A payment that went through this recently may be too new for reconciliation's search to have found. */
const JUST_PAID_SEC = 2 * 60 * 60;

/**
 * The payer has done their part and the money has not arrived yet. A card stopped at its security check
 * is NOT this: nothing will be taken unless they come back, so it must not block paying another way.
 */
export function isSettling(pi: IntentLike): boolean {
  return pi.status === 'processing' || (pi.status === 'requires_action' && pi.next_action?.type === 'verify_with_microdeposits');
}

/**
 * A value kept per Stripe account. The bare key is what versions before 0.54.0 wrote for the one account they
 * read, so the charging account adopts it, ONCE: left behind, a later switch would hand it to the wrong one.
 */
export function perAccountKey(key: string, account: Pick<TuitionAccount, 'accountId' | 'primary'>): string {
  const mine = `${key}:${account.accountId}`;
  const old = account.primary ? getSetting(key) : null;
  if (old !== null) {
    if (getSetting(mine) === null) setSetting(mine, old);
    deleteSetting(key);
  }
  return mine;
}

/** Make the daily check look at this payment again. It scans by when a payment was STARTED, so one started
 *  before the last check and paid after it would otherwise never be recorded. */
export function holdReconcileBelow(createdSec: number, account: Pick<TuitionAccount, 'accountId' | 'primary'>): void {
  const key = perAccountKey(SETTING_KEYS.reconcileCursor, account);
  const cursor = Number(getSetting(key));
  if (cursor && createdSec <= cursor) setSetting(key, String(createdSec - 1));
}

/**
 * The tuition a family has on its way, or null. THROWS when Stripe cannot be asked: a caller about to
 * charge somebody must read that as "do not charge", never as "nothing is on its way".
 */
export async function inFlightPayment(familyId: string): Promise<{ amountCents: number } | null> {
  const run = db
    .select({ amountCents: autopayRuns.amountCents })
    .from(autopayRuns)
    .where(and(eq(autopayRuns.familyId, familyId), eq(autopayRuns.status, 'pending')))
    .get();
  if (run) return { amountCents: run.amountCents };

  const { accounts, complete } = await tuitionAccounts();
  if (!accounts.length) return null;
  if (!complete) throw new Error('a Stripe account that takes tuition could not be read');
  const customer = db.select({ id: families.stripeCustomerId }).from(families).where(eq(families.id, familyId)).get()?.id;
  let onWay = false;
  let amountCents = 0;
  for (const account of accounts) {
    let found: Found[];
    try {
      found = await onItsWay(account, familyId, customer ?? null);
    } catch (e) {
      // An account that has never held tuition cannot stop a family paying (payments/stripe.ts).
      if (account.primary || hasHeldTuition(account.accountId)) throw e;
      continue;
    }
    if (!found.length) continue;
    onWay = true;
    holdReconcileBelow(Math.min(...found.map((p) => p.created)), account);
    amountCents += found.reduce((sum, p) => sum + netOfIntent(p.amount, p.metadata), 0);
  }
  return onWay ? { amountCents } : null;
}

type Found = { id: string; created: number; amount: number; metadata: Record<string, string> };

/** What one Stripe account has on its way from this family. */
async function onItsWay({ stripe, primary }: TuitionAccount, familyId: string, customer: string | null): Promise<Found[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const found: Found[] = [];
  // By customer first: this list is up to date the moment a payment changes, which search is not. Customers
  // belong to one account, and ours are all on the one we charge through.
  if (primary && customer) {
    for await (const pi of stripe.paymentIntents.list({ customer, created: { gte: nowSec - LOOKBACK_SEC }, limit: 100 })) {
      if (pi.metadata?.purpose !== 'students-billing') continue;
      const justPaid = pi.status === 'succeeded' && pi.created > nowSec - JUST_PAID_SEC && !recordedSplit(pi.id).length;
      if (isSettling(pi) || justPaid) found.push(pi);
    }
  }
  if (found.length) return found;
  // Then by family, for a payment made on the donation site or at the kiosk.
  const res = await stripe.paymentIntents.search({ query: `metadata["students_family_id"]:"${familyId}" AND status:"processing"`, limit: 100 });
  found.push(...res.data);
  if (!primary) {
    // Paid in the last two hours and not in the ledger yet: that app's call to us is late or was lost.
    const paid = await stripe.paymentIntents.search({ query: `metadata["students_family_id"]:"${familyId}" AND status:"succeeded" AND created>${nowSec - JUST_PAID_SEC}`, limit: 100 });
    found.push(...paid.data.filter((pi) => pi.metadata?.purpose === 'students-billing' && !recordedSplit(pi.id).length));
  }
  return found;
}
