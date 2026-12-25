// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Portal pay-now confirm-on-return (CLAUDE.md §13.2 — NO webhook) + the Stripe account picker (§10).
 * confirmPayment retrieves the PI (mocked), records a success to the ledger idempotently, and refuses
 * to record a PI that isn't this family's. The account picker persists the admin's choice (admin-only).
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import { freshApp, makeCtx, quietStripe, stripeList } from './harness';
import { guardianUsers, guardians, guardianFamilies, invites, paymentAllocations, payments, charges, chargeItems, invoiceItems, invoices, studentFees, feePlans, students, families, sessions, users, settings, paymentMethods, autopayEnrollments, autopayRuns } from '../src/db/schema';
import type { Role } from '../src/db/schema';

let app: Awaited<ReturnType<typeof freshApp>>;
let ledger: typeof import('../src/billing/ledger');
let settingsMod: typeof import('../src/settings');
let stripeMod: typeof import('../src/payments/stripe');
const caller = (role: Role, userId?: string) => app.appRouter.createCaller(makeCtx({ origin: 'lan', session: { role, source: 'local', username: role, userId: userId ?? `usr_${role}` } }).ctx);
const pub = () => app.appRouter.createCaller(makeCtx({ origin: 'lan' }).ctx);

// A mutable PI the mocked Stripe returns from retrieve().
let pi: { id: string; status: string; amount: number; amount_received: number; latest_charge: string | null; metadata: Record<string, string> };
/** Every payment the family has at Stripe, and the new ones the portal starts. */
let atStripe: Record<string, unknown>[] = [];
const started: unknown[] = [];
const fakeStripe = {
  ...quietStripe,
  customers: { create: async () => ({ id: 'cus_new' }) },
  paymentIntents: {
    ...quietStripe.paymentIntents,
    retrieve: async (id: string) => ({ ...pi, id }),
    list: () => stripeList(atStripe),
    create: async (args: unknown) => {
      started.push(args);
      return { id: 'pi_new', client_secret: 'cs_new' };
    },
  },
};

beforeAll(async () => {
  app = await freshApp();
  ledger = await import('../src/billing/ledger');
  settingsMod = await import('../src/settings');
  stripeMod = await import('../src/payments/stripe');
});
beforeEach(() => {
  const { db } = app.dbmod;
  atStripe = [];
  started.length = 0;
  // `charges` points at the invoice line it became, so it is cleared before invoice_items.
  for (const t of [autopayRuns, autopayEnrollments, paymentMethods, guardianUsers, guardians, guardianFamilies, invites, paymentAllocations, payments, charges, chargeItems, invoiceItems, invoices, studentFees, feePlans, students, families, sessions, users, settings]) db.delete(t).run();
});

/** A family with a $50 open invoice + a real parent account linked to it (via the invite door). */
async function familyWithParent() {
  const admin = caller('admin');
  const fam = await admin.people.familyCreate({ name: 'Ismail' });
  const plan = await admin.billing.feePlanCreate({ name: 'Tuition', amountCents: 5000, cadence: 'monthly' });
  await admin.people.studentCreate({ familyId: fam.id, fullName: 'Yusuf Ismail', feePlanId: plan.id });
  const g = await admin.people.guardianCreate({ familyId: fam.id, name: 'Abu Yusuf', email: 'abu@example.com' });
  await admin.billing.generateFamily({ familyId: fam.id, periodKey: '2026-07', label: 'Tuition — Jul 2026', dueDate: '2026-07-01' });
  const inv = await admin.auth.inviteCreate({ guardianId: g.id });
  await pub().auth.inviteAccept({ token: inv.token, password: 'parent-pass-1234' });
  const link = app.dbmod.db.select().from(guardianUsers).where(eq(guardianUsers.guardianId, g.id)).get()!;
  return { famId: fam.id, parentUserId: link.userId };
}

describe('portal.confirmPayment (record-on-return, no webhook)', () => {
  beforeEach(() => stripeMod._setStripeForTest({}, fakeStripe as unknown as Stripe));

  it('records a succeeded PI to the ledger, idempotently (no double)', async () => {
    const { famId, parentUserId } = await familyWithParent();
    pi = { id: 'pi_ok', status: 'succeeded', amount: 5000, amount_received: 5000, latest_charge: 'ch_1', metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: famId } };
    const parent = caller('parent', parentUserId);
    expect(await parent.portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_ok' })).toEqual({ status: 'succeeded', recorded: true });
    expect(ledger.familyBalance(famId)).toMatchObject({ owedCents: 0, creditCents: 0 });
    // A second confirm (Elements retried / double-submit) must NOT double-charge the ledger.
    await parent.portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_ok' });
    expect(ledger.familyBalance(famId)).toMatchObject({ owedCents: 0, creditCents: 0 });
  });

  it('does not record a non-succeeded PI', async () => {
    const { famId, parentUserId } = await familyWithParent();
    pi = { id: 'pi_pending', status: 'requires_payment_method', amount: 5000, amount_received: 0, latest_charge: null, metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: famId } };
    const r = await caller('parent', parentUserId).portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_pending' });
    expect(r).toMatchObject({ recorded: false });
    expect(ledger.familyBalance(famId).owedCents).toBe(5000);
  });

  it('refuses a PI that belongs to another family (the wall)', async () => {
    const { famId, parentUserId } = await familyWithParent();
    pi = { id: 'pi_other', status: 'succeeded', amount: 5000, amount_received: 5000, latest_charge: 'ch_x', metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: 'fam_someone_else' } };
    await expect(caller('parent', parentUserId).portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_other' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(ledger.familyBalance(famId).owedCents).toBe(5000);
  });

  it('refuses a family the parent is not linked to', async () => {
    const { parentUserId } = await familyWithParent();
    pi = { id: 'pi_ok', status: 'succeeded', amount: 5000, amount_received: 5000, latest_charge: null, metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: 'fam_x' } };
    await expect(caller('parent', parentUserId).portal.confirmPayment({ familyId: 'fam_x', paymentIntentId: 'pi_ok' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  /**
   * A PARENT PAYS ONE LINE (0.43.0). Their bill is $50 tuition + a $20 book fee; they tick the book fee
   * and pay $20. The oldest-due-first rule would have put that on the tuition.
   */
  it('settles the line the parent ticked, not the oldest one', async () => {
    const { famId, parentUserId } = await familyWithParent();
    const admin = caller('admin');
    const studentId = (await admin.billing.familyBilling({ familyId: famId })).students[0].id;
    await admin.billing.chargeAdd({ bill: 'period', studentId, source: { kind: 'custom', label: 'Book fee', amountCents: 2000 }, periodKey: '2026-07' });
    const parent = caller('parent', parentUserId);

    const book = (await parent.portal.myFamily()).families[0].invoices[0].items.find((i) => i.label === 'Book fee')!;
    expect(book.kind).toBe('charge');
    pi = { id: 'pi_book', status: 'succeeded', amount: 2000, amount_received: 2000, latest_charge: 'ch_b', metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: famId } };
    await parent.portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_book', lines: [{ itemId: book.id, amountCents: 2000 }] });

    const lines = (await parent.portal.myFamily()).families[0].invoices[0].items;
    expect(lines.find((l) => l.label === 'Book fee')!.balanceCents).toBe(0);
    expect(lines.find((l) => l.label === 'Tuition')!.balanceCents).toBe(5000); // untouched
  });

  /** Stripe has already taken the money by the time we get here, so a stale tick list must never cost a
   *  recorded payment. It falls back to the ordinary oldest-first allocation instead. */
  it('records the money anyway when the ticked lines do not match the charge', async () => {
    const { famId, parentUserId } = await familyWithParent();
    const parent = caller('parent', parentUserId);
    const tuition = (await parent.portal.myFamily()).families[0].invoices[0].items[0];
    pi = { id: 'pi_stale', status: 'succeeded', amount: 5000, amount_received: 5000, latest_charge: 'ch_s', metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: famId } };

    // Claims $20 of a $50 charge — the lists disagree, so the lines are ignored, not the payment.
    const r = await parent.portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_stale', lines: [{ itemId: tuition.id, amountCents: 2000 }] });
    expect(r).toMatchObject({ recorded: true });
    expect(ledger.familyBalance(famId).owedCents).toBe(0);
  });
});

describe('a bank payment on its way', () => {
  beforeEach(() => stripeMod._setStripeForTest({}, fakeStripe as unknown as Stripe));
  const bank = (famId: string, o: Record<string, unknown> = {}) => ({ id: 'pi_bank', status: 'processing', created: Math.floor(Date.now() / 1000) - 86400, amount: 5000, metadata: { purpose: 'students-billing', omos_app: 'students-portal', students_family_id: famId }, ...o });

  it('stops a second payment and tells the page how much is coming', async () => {
    const { famId, parentUserId } = await familyWithParent();
    const parent = caller('parent', parentUserId);
    app.dbmod.db.update(families).set({ stripeCustomerId: 'cus_1' }).run();
    expect(await parent.portal.paymentInProgress({ familyId: famId })).toBeNull();

    atStripe = [bank(famId, { amount: 5040, metadata: { purpose: 'students-billing', students_fee_cents: '40' } })];
    expect(await parent.portal.paymentInProgress({ familyId: famId })).toEqual({ amountCents: 5000 }); // the tuition, not the fee
    await expect(parent.portal.createPayment({ familyId: famId, amountCents: 5000 })).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(started).toHaveLength(0);

    atStripe = [bank(famId, { status: 'canceled' })]; // it bounced
    await parent.portal.createPayment({ familyId: famId, amountCents: 5000 });
    expect(started).toHaveLength(1);
  });

  it('stops one while an autopay charge has no answer yet', async () => {
    const { famId, parentUserId } = await familyWithParent();
    const ts = new Date();
    app.dbmod.db.insert(autopayRuns).values({ id: 'apr_1', familyId: famId, runDate: '2026-07-01', amountCents: 5000, status: 'pending', stripePaymentIntentId: null, attempt: 1, createdAt: ts, updatedAt: ts }).run();
    await expect(caller('parent', parentUserId).portal.createPayment({ familyId: famId, amountCents: 5000 })).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('is only the family’s own to see', async () => {
    const { parentUserId } = await familyWithParent();
    await expect(caller('parent', parentUserId).portal.paymentInProgress({ familyId: 'fam_x' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('makes the daily check look at it again, even when it has already gone past', async () => {
    const { famId, parentUserId } = await familyWithParent();
    app.dbmod.db.insert(settings).values({ key: 'stripe_reconcile_cursor', value: '5000', updatedAt: new Date() }).run();
    pi = bank(famId, { created: 4000 }) as never;
    expect(await caller('parent', parentUserId).portal.confirmPayment({ familyId: famId, paymentIntentId: 'pi_bank' })).toEqual({ status: 'processing', recorded: false });
    expect(settingsMod.getSetting(`stripe_reconcile_cursor:${stripeMod.stripeAccountId()}`)).toBe('3999');
  });
});

describe('switching to another Stripe account', () => {
  /** The platform's key vault, which knows two accounts. */
  let known: string[] = [];
  const asked: string[] = [];
  let cfg: typeof import('../src/config')['config'];
  let before: { omosBaseUrl: string; omosAppSecret: string };
  beforeAll(async () => {
    cfg = (await import('../src/config')).config;
    before = { omosBaseUrl: cfg.omosBaseUrl, omosAppSecret: cfg.omosAppSecret };
  });
  beforeEach(() => {
    known = ['acct_old', 'acct_new'];
    asked.length = 0;
    Object.assign(cfg, { omosBaseUrl: 'http://platform.test', omosAppSecret: 'x' });
    vi.stubGlobal('fetch', async (url: string) => {
      const id = new URL(url).searchParams.get('account') ?? '';
      asked.push(id);
      return known.includes(id) ? new Response(JSON.stringify({ id, publishableKey: 'pk_test', secretKey: 'sk_test' })) : new Response('', { status: 404 });
    });
    settingsMod.setChosenStripeAccount('acct_old');
    stripeMod._setStripeForTest({ accountId: 'acct_old' }, fakeStripe as unknown as Stripe);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(cfg, before);
  });
  async function savedCard() {
    const { famId } = await familyWithParent();
    const { db } = app.dbmod;
    const ts = new Date();
    db.update(families).set({ stripeCustomerId: 'cus_1' }).run();
    db.insert(paymentMethods).values({ id: 'pm_1', familyId: famId, type: 'card', brand: 'visa', last4: '4242', isDefault: true, createdAt: ts }).run();
    db.insert(autopayEnrollments).values({ familyId: famId, enabled: true, defaultPmId: 'pm_1', consentAt: ts, failureCount: 0, nextAttemptAt: null, createdAt: ts, updatedAt: ts }).run();
    return famId;
  }
  const cards = () => app.dbmod.db.select().from(paymentMethods).all().length;

  it('is refused until the admin confirms, and says what is at stake', async () => {
    await savedCard();
    const admin = caller('admin');
    expect((await admin.settings.stripeAccountsGet()).saved).toEqual({ cards: 1, autopay: 1 });
    await expect(admin.settings.stripeAccountSet({ accountId: 'acct_new' })).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(cards()).toBe(1);
    expect(settingsMod.getChosenStripeAccount()).toBe('acct_old');

    expect(await admin.settings.stripeAccountSet({ accountId: 'acct_new', confirmed: true })).toMatchObject({ ok: true, reset: true });
    expect(cards()).toBe(0);
    expect(app.dbmod.db.select().from(autopayEnrollments).get()).toMatchObject({ enabled: false, defaultPmId: null });
  });

  it('does not ask when nothing would be lost: the same account again, or no saved cards', async () => {
    const admin = caller('admin');
    expect(await admin.settings.stripeAccountSet({ accountId: 'acct_new' })).toMatchObject({ ok: true });
    await savedCard();
    expect(await admin.settings.stripeAccountSet({ accountId: 'acct_new' })).toMatchObject({ ok: true, reset: false });
    expect(cards()).toBe(1);
  });

  it('changes nothing when the new account cannot be reached', async () => {
    await savedCard();
    known = ['acct_old'];
    await expect(caller('admin').settings.stripeAccountSet({ accountId: 'acct_new', confirmed: true })).rejects.toThrow(/nothing was changed/);
    expect(cards()).toBe(1);
    expect(settingsMod.getChosenStripeAccount()).toBe('acct_old');
    expect(stripeMod.stripeAccountId()).toBe('acct_old'); // and payments still work
  });

  it('does not leave a family stuck behind a charge the old account never answered', async () => {
    const famId = await savedCard();
    const ts = new Date();
    app.dbmod.db.insert(autopayRuns).values({ id: 'apr_1', familyId: famId, runDate: '2026-07-01', amountCents: 5000, status: 'pending', stripePaymentIntentId: 'pi_bank', attempt: 1, createdAt: ts, updatedAt: ts }).run();
    pi = { id: 'pi_bank', status: 'processing', amount: 5000, amount_received: 0, latest_charge: null, metadata: {} };
    await caller('admin').settings.stripeAccountSet({ accountId: 'acct_new', confirmed: true });
    expect(app.dbmod.db.select().from(autopayRuns).get()!.status).toBe('failed');
  });
});

describe('settings — Stripe account picker (§10)', () => {
  it('persists the admin\'s chosen account; standalone has no accounts + not ready; admin-only', async () => {
    await stripeMod.loadStripeKeys(); // reset any client a prior describe injected (no Fabric → clears it)
    const admin = caller('admin');
    // Standalone (no Fabric in tests): empty list, nothing chosen, not ready.
    expect(await admin.settings.stripeAccountsGet()).toMatchObject({ accounts: [], chosenId: '', ready: false });
    const r = await admin.settings.stripeAccountSet({ accountId: 'acct_123' });
    expect(r).toMatchObject({ ok: false, ready: false }); // loadStripeKeys can't reach the Fabric offline
    expect(settingsMod.getChosenStripeAccount()).toBe('acct_123');
    expect(await admin.settings.stripeAccountsGet()).toMatchObject({ chosenId: 'acct_123' });
    for (const role of ['finance', 'parent'] as Role[]) {
      await expect(caller(role).settings.stripeAccountsGet()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
  });
});
