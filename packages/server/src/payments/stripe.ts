// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The ONE Stripe integration point (CLAUDE.md §13.1, §16 — nothing else imports the SDK). Keys are
 * fetched over the Fabric from the OS core (`GET /api/fabric/stripe?account=<id>`), which returns the
 * publishable key (→ browser) and the secret key (server memory ONLY — never DB, never logs). The
 * account is the one the admin PICKED in-app (Settings → Payments), falling back to the STRIPE_ACCOUNT
 * manifest default. If the platform is unreachable or no account is chosen, the payment features report
 * "temporarily unavailable" and everything else keeps working. There is no Stripe webhook — payments
 * are recorded by the Fabric record-payment calls (donations/kiosk), the portal's confirm-on-return,
 * autopay's synchronous confirm, and the daily reconciliation (§11.4).
 */
import Stripe from 'stripe';
import { config, fabricConfigured } from '../config';
import { getChosenStripeAccount, getSetting, setSetting, settingKeysWithPrefix } from '../settings';
import { listStripeAccounts } from '../fabric/platform';
import { makeLog } from '../logger';

const log = makeLog('stripe');

interface StripeKeys {
  accountId: string;
  publishableKey: string;
  secretKey: string;
}

let keys: StripeKeys | null = null;
let client: Stripe | null = null;

/** The account to charge tuition through: the admin's in-app choice, else the manifest default. */
function chosenAccount(): string {
  return getChosenStripeAccount() || config.stripeAccount;
}

/** The vault id of the account tuition is charged through, for the Fabric to hand to Donations and Kiosk
 *  (§11.2 `info`). A reference, never a key. Null when nobody has chosen one. */
export function tuitionAccountId(): string | null {
  return chosenAccount() || null;
}

/** One account's keys from the OS vault, or null. Never throws; never logs key material. */
async function fetchKeys(account: string): Promise<StripeKeys | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/stripe?account=${encodeURIComponent(account)}`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) {
      log.warn('stripe keys unavailable', { status: res.status });
      return null;
    }
    const k = (await res.json()) as { id?: string; publishableKey?: string; secretKey?: string };
    if (!k.secretKey || !k.publishableKey) return null;
    return { accountId: k.id ?? account, publishableKey: k.publishableKey, secretKey: k.secretKey };
  } catch {
    return null;
  }
}

/** (Re)load the chosen account's keys from the Fabric. Safe to call on boot + on settings change.
 *  Returns true on success. Never throws; never logs key material. */
export async function loadStripeKeys(): Promise<boolean> {
  others.clear();
  listed = null;
  const account = chosenAccount();
  // A failed reload must NOT leave the PREVIOUS account's client live — otherwise a failed account switch
  // silently keeps charging the old account. Cleared, payments show "temporarily unavailable".
  keys = fabricConfigured() && account ? await fetchKeys(account) : null;
  client = keys ? new Stripe(keys.secretKey) : null;
  if (keys) log.info('stripe keys loaded'); // never the keys themselves
  return keys !== null;
}

// ── Every account tuition may be sitting in ─────────────────────────────────────────────────────
/**
 * Donations and Kiosk may charge through a different account from this app (a card reader belongs to one
 * account), and an office may have switched accounts since a payment was taken. So the checks that READ
 * Stripe (reconciliation, "is this family already paying?", refunds) look in every account in the vault.
 * CHARGING still uses the chosen account alone.
 */
export interface TuitionAccount {
  accountId: string;
  stripe: Stripe;
  /** The account this app charges through. */
  primary: boolean;
}

/** Clients for the other accounts, kept briefly: autopay asks once per family, and the platform limits calls. */
const others = new Map<string, { at: number; stripe: Stripe }>();
let listed: { at: number; ids: string[] } | null = null;
const OTHERS_TTL_MS = 10 * 60_000;
/** Set by tests instead of asking a platform. A null client is an account that cannot be reached. */
let testOthers: { accountId: string; stripe: Stripe | null }[] | null = null;

const SEEN_PREFIX = 'stripe_tuition_seen:';
/** Remember that an account has held tuition, so not being able to read it matters. */
export function markTuitionAccount(accountId: string): void {
  if (getSetting(SEEN_PREFIX + accountId) !== '1') setSetting(SEEN_PREFIX + accountId, '1');
}
export const hasHeldTuition = (accountId: string): boolean => getSetting(SEEN_PREFIX + accountId) === '1';

async function otherAccountIds(): Promise<string[] | null> {
  if (testOthers) return testOthers.map((a) => a.accountId);
  if (listed && Date.now() - listed.at < OTHERS_TTL_MS) return listed.ids;
  const list = await listStripeAccounts();
  if (!list) return null;
  listed = { at: Date.now(), ids: list.map((a) => a.id) };
  return listed.ids;
}

async function otherClient(accountId: string): Promise<Stripe | null> {
  if (testOthers) return testOthers.find((a) => a.accountId === accountId)?.stripe ?? null;
  const hit = others.get(accountId);
  if (hit && Date.now() - hit.at < OTHERS_TTL_MS) return hit.stripe;
  const k = await fetchKeys(accountId);
  if (!k) return null;
  const stripe = new Stripe(k.secretKey);
  others.set(accountId, { at: Date.now(), stripe });
  return stripe;
}

/**
 * The accounts that can be read right now, the charging account first.
 *
 * `complete` is false when one that HAS held tuition could not be read: a payment may be sitting there, so
 * nobody should be charged on this answer. An account that never has cannot hold autopay up. A masjid's
 * unrelated account with a stale key would otherwise stop tuition collection for good.
 */
export async function tuitionAccounts(): Promise<{ accounts: TuitionAccount[]; complete: boolean }> {
  if (!client) await loadStripeKeys();
  const accounts: TuitionAccount[] = client && keys ? [{ accountId: keys.accountId, stripe: client, primary: true }] : [];
  let complete = accounts.length > 0 || !chosenAccount();
  const ids = await otherAccountIds();
  const mine = new Set([keys?.accountId, chosenAccount()]);
  for (const id of ids ?? seenAccountIds()) {
    if (mine.has(id)) continue;
    const stripe = await otherClient(id);
    if (stripe) accounts.push({ accountId: id, stripe, primary: false });
    else if (hasHeldTuition(id)) complete = false;
  }
  return { accounts, complete };
}

/** The accounts we know have held tuition: what is left to go on when the platform's list cannot be read. */
function seenAccountIds(): string[] {
  return settingKeysWithPrefix(SEEN_PREFIX).map((k) => k.slice(SEEN_PREFIX.length));
}

/**
 * For tests / offline: inject keys + a client directly (never used in production).
 *
 * `null` means NO CLIENT, and is distinct from omitting the argument (0.48.0). It used to be
 * `c ?? new Stripe(...)`, so a test passing null to simulate "the payments connection is down" got a real
 * Stripe SDK instance pointed at api.stripe.com instead — the test then failed on a live network error
 * rather than on the branch it meant to exercise, which is a quietly misleading way for a test to pass or
 * fail. Only an omitted argument builds a real client now.
 */
export function _setStripeForTest(k: { publishableKey?: string; secretKey?: string; accountId?: string }, c?: Stripe | null, more: { accountId: string; stripe: Stripe | null }[] = []): void {
  testOthers = more;
  keys = { accountId: k.accountId ?? 'acct_test', publishableKey: k.publishableKey ?? 'pk_test', secretKey: k.secretKey ?? 'sk_test' };
  client = c === undefined ? new Stripe(keys.secretKey) : c;
}

export function stripeClient(): Stripe | null {
  return client;
}
export function stripeReady(): boolean {
  return client !== null;
}
export function publishableKey(): string | null {
  return keys?.publishableKey ?? null;
}
export function stripeAccountId(): string | null {
  return keys?.accountId ?? null;
}
