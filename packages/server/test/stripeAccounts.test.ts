// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * More than one Stripe account (0.54.0). The kiosk's reader and the donation site may take tuition through a
 * different account from the portal, and an office may have switched. Money in any of them must be found once,
 * refunded where it was taken, and never charged again while it is on its way.
 */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import type Stripe from 'stripe';
import { freshApp, makeCtx, stripeList } from './harness';
import { autopayRuns, auditLog, feePlans, families, invoiceItems, invoices, paymentAllocations, payments, settings, studentFees, students } from '../src/db/schema';
import type { Role } from '../src/db/schema';

let app: Awaited<ReturnType<typeof freshApp>>;
let recon: typeof import('../src/payments/reconcile');
let ledger: typeof import('../src/billing/ledger');
let inFlight: typeof import('../src/payments/inFlight');
let stripeMod: typeof import('../src/payments/stripe');
let settingsMod: typeof import('../src/settings');
const caller = (role: Role) => app.appRouter.createCaller(makeCtx({ origin: 'lan', session: { role, source: 'local', username: role, userId: `usr_${role}` } }).ctx);
const actor = { userId: null, role: 'system', name: 'reconciliation' };

/** One Stripe account that really filters its search, so a wrong cursor or a wrong account shows. */
function account(id: string) {
  const a = {
    id,
    down: false,
    pis: [] as { id: string; created: number; status: string; amount: number; amount_received: number; latest_charge: unknown; metadata: Record<string, string> }[],
    sinceAsked: [] as number[],
    refunded: [] as string[],
    stripe: null as unknown as Stripe,
  };
  const up = () => { if (a.down) throw new Error('cannot reach Stripe'); };
  a.stripe = {
    paymentIntents: {
      list: () => { up(); return stripeList([]); },
      retrieve: async (pi: string) => {
        up();
        const p = a.pis.find((x) => x.id === pi);
        if (!p) throw Object.assign(new Error('No such payment_intent'), { code: 'resource_missing' });
        return { ...p, latest_charge: { id: 'ch_1', refunded: a.refunded.includes(pi), disputed: false } };
      },
      search: async ({ query }: { query: string }) => {
        up();
        const status = /status:"(\w+)"/.exec(query)?.[1];
        const since = Number(/created>(\d+)/.exec(query)?.[1] ?? 0);
        const fam = /students_family_id"\]:"([^"]+)"/.exec(query)?.[1];
        if (status === 'succeeded' && !fam) a.sinceAsked.push(since);
        return { data: a.pis.filter((p) => p.status === status && p.created > since && (!fam || p.metadata.students_family_id === fam)), has_more: false, next_page: null };
      },
    },
    refunds: { list: () => { up(); return stripeList([]); }, create: async ({ payment_intent }: { payment_intent: string }) => { up(); a.refunded.push(payment_intent); return { id: 're_1', status: 'succeeded' }; } },
    disputes: { list: () => { up(); return stripeList([]); } },
  } as unknown as Stripe;
  return a;
}
type Fake = ReturnType<typeof account>;
let portal: Fake;
let kiosk: Fake;
const wire = (more: { accountId: string; stripe: Stripe | null }[] = [{ accountId: kiosk.id, stripe: kiosk.stripe }]) => stripeMod._setStripeForTest({ accountId: portal.id }, portal.stripe, more);

const now = () => Math.floor(Date.now() / 1000);
const take = (a: Fake, id: string, familyId: string, o: Partial<Fake['pis'][number]> = {}) =>
  a.pis.push({ id, created: now() - 86_400, status: 'succeeded', amount: 5000, amount_received: 5000, latest_charge: 'ch_1', metadata: { purpose: 'students-billing', omos_app: 'kiosk', students_family_id: familyId }, ...o });
const cursorOf = (id: string) => settingsMod.getSetting(`stripe_reconcile_cursor:${id}`);
const rows = () => app.dbmod.db.select().from(payments).all();

beforeAll(async () => {
  app = await freshApp();
  recon = await import('../src/payments/reconcile');
  ledger = await import('../src/billing/ledger');
  inFlight = await import('../src/payments/inFlight');
  stripeMod = await import('../src/payments/stripe');
  settingsMod = await import('../src/settings');
});
beforeEach(() => {
  const { db } = app.dbmod;
  for (const t of [autopayRuns, paymentAllocations, payments, invoiceItems, invoices, studentFees, feePlans, students, families, auditLog, settings]) db.delete(t).run();
  portal = account('acct_portal');
  kiosk = account('acct_kiosk');
  wire();
});

async function family() {
  const admin = caller('admin');
  const fam = await admin.people.familyCreate({ name: 'Ismail' });
  const plan = await admin.billing.feePlanCreate({ name: 'Tuition', amountCents: 5000, cadence: 'monthly' });
  await admin.people.studentCreate({ familyId: fam.id, fullName: 'Yusuf Ismail', feePlanId: plan.id });
  await admin.billing.generateFamily({ familyId: fam.id, periodKey: '2026-06', label: 'Tuition — Jun 2026', dueDate: '2026-06-01' });
  return fam.id;
}

describe('the daily check', () => {
  it('finds tuition in every account, once, and writes down which one took it', async () => {
    const fam = await family();
    take(kiosk, 'pi_k', fam);
    take(portal, 'pi_p', fam, { metadata: { purpose: 'students-billing', omos_app: 'donations', students_family_id: fam } });
    expect(await recon.reconcile(actor)).toMatchObject({ ok: true, complete: true, recorded: 2 });
    expect(await recon.reconcile(actor)).toMatchObject({ recorded: 0 });
    expect(rows().map((r) => [(r.externalRef as Record<string, unknown>).stripePaymentIntentId, (r.externalRef as Record<string, unknown>).stripeAccountId]).sort()).toEqual([['pi_k', 'acct_kiosk'], ['pi_p', 'acct_portal']]);
  });

  it('keeps a cursor for each account, so a busy one cannot hide an older payment in another', async () => {
    const fam = await family();
    take(portal, 'pi_new', fam, { created: now() - 7200 });
    await recon.reconcile(actor);
    expect(Number(cursorOf('acct_portal'))).toBeGreaterThan(now() - 7300);
    take(kiosk, 'pi_old', fam, { created: now() - 5 * 86_400 }); // older than the portal's cursor
    expect(await recon.reconcile(actor)).toMatchObject({ recorded: 1 });
    expect(cursorOf('acct_kiosk')).not.toBe(cursorOf('acct_portal'));
  });

  it('gives the cursor from before this release to the charging account, once', async () => {
    const fam = await family();
    const old = now() - 3 * 86_400;
    settingsMod.setSetting('stripe_reconcile_cursor', String(old));
    take(portal, 'pi_p', fam);
    await recon.reconcile(actor);
    expect(portal.sinceAsked).toEqual([old - 1]);
    expect(kiosk.sinceAsked[0]).toBeLessThan(old - 86_400); // its own first look, not the portal's place
    expect(settingsMod.getSetting('stripe_reconcile_cursor')).toBeNull();
    // Switching accounts later must not hand the old place to the new one.
    stripeMod._setStripeForTest({ accountId: 'acct_kiosk' }, kiosk.stripe, [{ accountId: 'acct_portal', stripe: portal.stripe }]);
    const before = cursorOf('acct_portal');
    await recon.reconcile(actor);
    expect(cursorOf('acct_portal')).toBe(before);
  });

  it('is not finished while an account that takes tuition cannot be read, so autopay waits', async () => {
    const fam = await family();
    take(kiosk, 'pi_k', fam);
    await recon.reconcile(actor);
    kiosk.down = true;
    expect(await recon.reconcile(actor)).toMatchObject({ ok: true, complete: false });
    wire([{ accountId: 'acct_kiosk', stripe: null }]); // its keys will not load at all
    expect(await recon.reconcile(actor)).toMatchObject({ ok: true, complete: false });
  });

  it('is not held up by an account that has never taken any', async () => {
    kiosk.down = true;
    expect(await recon.reconcile(actor)).toMatchObject({ ok: true, complete: true });
    wire([{ accountId: 'acct_other', stripe: null }]);
    expect(await recon.reconcile(actor)).toMatchObject({ ok: true, complete: true });
  });
});

describe('a refund', () => {
  it('goes to the account that took the payment, whatever the payment itself says', async () => {
    const fam = await family();
    take(kiosk, 'pi_k', fam);
    await recon.reconcile(actor);
    // The kiosk fills this field in on the push path, so a wrong value must not misdirect money.
    app.dbmod.db.update(payments).set({ externalRef: { stripePaymentIntentId: 'pi_k', stripeAccountId: 'acct_portal' } }).run();
    await caller('finance').billing.refund({ key: 'pi_k' });
    expect(kiosk.refunded).toEqual(['pi_k']);
    expect(portal.refunded).toEqual([]);
    expect(ledger.familyBalance(fam).owedCents).toBe(5000);
  });

  it('changes nothing when the account that took it cannot be reached', async () => {
    const fam = await family();
    take(kiosk, 'pi_k', fam);
    await recon.reconcile(actor);
    kiosk.down = true;
    await expect(caller('finance').billing.refund({ key: 'pi_k' })).rejects.toThrow();
    wire([{ accountId: 'acct_kiosk', stripe: null }]);
    await expect(caller('finance').billing.refund({ key: 'pi_k' })).rejects.toThrow();
    expect(rows().filter((r) => r.reversalOf)).toHaveLength(0);
    expect(ledger.familyBalance(fam).owedCents).toBe(0);
  });
});

describe('“is this family already paying?”', () => {
  it('sees a payment settling, or just taken, in another account', async () => {
    const fam = await family();
    expect(await inFlight.inFlightPayment(fam)).toBeNull();
    take(kiosk, 'pi_slow', fam, { status: 'processing' });
    expect(await inFlight.inFlightPayment(fam)).toEqual({ amountCents: 5000 });
    kiosk.pis = [];
    take(kiosk, 'pi_now', fam, { created: now() - 60 }); // paid a minute ago; the kiosk's call has not reached us
    expect(await inFlight.inFlightPayment(fam)).toEqual({ amountCents: 5000 });
    expect(await inFlight.inFlightPayment('fam_other')).toBeNull();
    await recon.reconcile(actor);
    expect(await inFlight.inFlightPayment(fam)).toBeNull(); // recorded now, so it is not "on its way"
  });

  it('refuses to answer when an account that takes tuition cannot be read', async () => {
    const fam = await family();
    kiosk.down = true;
    expect(await inFlight.inFlightPayment(fam)).toBeNull(); // never held any: cannot stop a family paying
    stripeMod.markTuitionAccount('acct_kiosk');
    await expect(inFlight.inFlightPayment(fam)).rejects.toThrow();
    wire([{ accountId: 'acct_kiosk', stripe: null }]);
    await expect(inFlight.inFlightPayment(fam)).rejects.toThrow();
  });
});
