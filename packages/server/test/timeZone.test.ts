// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The school's own clock (0.54.0). Every nightly job used to run at a UTC hour and read the UTC day, so a
 * school in California charged autopay the evening BEFORE a bill was due. What is pinned here: which day it
 * is, that each job fires at its hour in local time through both clock changes, and that no clock change and
 * no change of zone ever charges a family twice.
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import { freshApp, makeCtx, quietStripe } from './harness';
import { auditLog, autopayEnrollments, autopayRuns, feePlans, families, invoiceItems, invoices, paymentAllocations, paymentMethods, payments, settings, standingPayments, studentFees, students } from '../src/db/schema';
import type { Role } from '../src/db/schema';

let app: Awaited<ReturnType<typeof freshApp>>;
let dates: typeof import('../src/settings/dates');
let sched: typeof import('../src/payments/scheduler');
let ledger: typeof import('../src/billing/ledger');
let stripeMod: typeof import('../src/payments/stripe');
const caller = (role: Role) => app.appRouter.createCaller(makeCtx({ origin: 'lan', session: { role, source: 'local', username: role, userId: `usr_${role}` } }).ctx);

const NY = 'America/New_York';
const LA = 'America/Los_Angeles';

/** Every PaymentIntent autopay created. */
let charges: { amount: number }[] = [];
let nextPi = 1;
const fakeStripe = {
  ...quietStripe,
  paymentIntents: {
    ...quietStripe.paymentIntents,
    create: async (args: { amount: number; metadata: Record<string, string> }) => {
      charges.push(args);
      return { id: `pi_${nextPi++}`, status: 'succeeded', amount: args.amount, amount_received: args.amount, metadata: args.metadata, latest_charge: 'ch_1' };
    },
  },
};

beforeAll(async () => {
  app = await freshApp({ fabric: true });
  dates = await import('../src/settings/dates');
  sched = await import('../src/payments/scheduler');
  ledger = await import('../src/billing/ledger');
  stripeMod = await import('../src/payments/stripe');
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 503 }));
});
beforeEach(() => {
  const { db } = app.dbmod;
  for (const t of [autopayRuns, autopayEnrollments, paymentMethods, standingPayments, paymentAllocations, payments, invoiceItems, invoices, studentFees, feePlans, students, families, auditLog, settings]) db.delete(t).run();
  charges = [];
  stripeMod._setStripeForTest({}, fakeStripe as unknown as Stripe);
  sched._resetDailyForTest();
});
afterEach(() => {
  sched._resetDailyForTest();
  vi.useRealTimers();
});

describe('which day it is', () => {
  it('is the school’s day, not the UTC one', () => {
    const lateEvening = new Date('2026-07-02T02:30:00Z'); // 10:30 PM on 1 July in New York
    expect(dates.localDay(lateEvening, 'UTC')).toBe('2026-07-02');
    expect(dates.localDay(lateEvening, NY)).toBe('2026-07-01');
    expect(dates.localDay(new Date('2026-07-01T20:00:00Z'), 'Asia/Karachi')).toBe('2026-07-02');
  });

  it('is right on both sides of a clock change', () => {
    // New York springs forward at 07:00Z on 8 March 2026 and falls back at 06:00Z on 1 November.
    for (const [at, day] of [['2026-03-08T04:59:00Z', '2026-03-07'], ['2026-03-08T05:00:00Z', '2026-03-08'], ['2026-03-09T03:59:00Z', '2026-03-08'], ['2026-03-09T04:00:00Z', '2026-03-09'], ['2026-11-01T03:59:00Z', '2026-10-31'], ['2026-11-02T04:59:00Z', '2026-11-01'], ['2026-11-02T05:00:00Z', '2026-11-02']])
      expect(dates.localDay(new Date(at!), NY), at).toBe(day);
  });

  it('keeps a day somebody typed, wherever the school is', () => {
    for (const tz of [LA, 'Pacific/Auckland', 'UTC']) {
      dates.setTimeZone(tz);
      expect(dates.storedDay(dates.dayToInstant('2026-07-05')), tz).toBe('2026-07-05');
    }
    dates.setTimeZone(NY);
    expect(dates.storedDay(new Date('2026-07-06T01:15:00Z'))).toBe('2026-07-05'); // a card payment IS a moment
  });
});

describe('the setting', () => {
  it('follows the server until somebody chooses, and refuses what is not a zone', async () => {
    const admin = caller('admin');
    expect(await admin.settings.get()).toMatchObject({ timeZone: 'UTC', timeZoneChosen: false });
    await admin.settings.set({ timeZone: NY });
    expect(await admin.settings.get()).toMatchObject({ timeZone: NY, timeZoneChosen: true });
    expect((await admin.settings.get()).timeZones).toContain(LA);
    for (const bad of ['Mars/Olympus', '+05:00', '', "UTC'; --"]) await expect(admin.settings.set({ timeZone: bad }), bad).rejects.toThrow();
    expect(dates.getTimeZone()).toBe(NY);
    await expect(caller('finance').settings.set({ timeZone: LA })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('gives a payment form the school’s today', async () => {
    vi.useFakeTimers({ now: new Date('2026-07-02T02:30:00Z'), toFake: ['Date'] });
    await caller('admin').settings.set({ timeZone: NY });
    expect((await caller('finance').settings.display()).today).toBe('2026-07-01');
  });
});

describe('when the nightly jobs run', () => {
  /** Look at the clock once a minute, as the app does, and note every moment a job started and its day. */
  async function fires(tz: string, from: string, hours: number, at = '06:00') {
    sched._resetDailyForTest();
    dates.setTimeZone(tz);
    const seen: [string, string][] = [];
    let now = new Date(from);
    const job = { name: 'probe', at, run: (today: string) => void seen.push([now.toISOString().slice(0, 16), today]) };
    for (let m = 0; m <= hours * 60; m++) {
      now = new Date(Date.parse(from) + m * 60_000);
      await sched.tickDaily(now, [job]);
    }
    return seen;
  }

  it('starts at 6 in the morning where the school is, once a day, as the clocks go forward', async () => {
    expect(await fires(NY, '2026-03-06T12:00:00Z', 72)).toEqual([['2026-03-07T11:00', '2026-03-07'], ['2026-03-08T10:00', '2026-03-08'], ['2026-03-09T10:00', '2026-03-09']]);
  });

  it('and as they go back', async () => {
    expect(await fires(NY, '2026-10-30T12:00:00Z', 72)).toEqual([['2026-10-31T10:00', '2026-10-31'], ['2026-11-01T11:00', '2026-11-01'], ['2026-11-02T11:00', '2026-11-02']]);
  });

  it('runs the 2 AM billing once on the night 2 AM does not exist', async () => {
    expect(await fires(NY, '2026-03-07T12:00:00Z', 48, '02:00')).toEqual([['2026-03-08T07:00', '2026-03-08'], ['2026-03-09T06:00', '2026-03-09']]);
    expect((await fires('Europe/Berlin', '2026-03-28T12:00:00Z', 48, '02:00')).map((s) => s[1])).toEqual(['2026-03-29', '2026-03-30']);
  });

  it('and once on the night it happens twice', async () => {
    expect((await fires('Europe/Berlin', '2026-10-24T12:00:00Z', 48, '02:00')).map((s) => s[1])).toEqual(['2026-10-25', '2026-10-26']);
    expect((await fires(NY, '2026-10-31T12:00:00Z', 48, '01:30')).map((s) => s[1])).toEqual(['2026-11-01', '2026-11-02']);
  });

  it('starts nothing just because the app was restarted, or the zone changed, later in the day', async () => {
    const ran: string[] = [];
    const jobs = [{ name: 'probe', at: '06:00', run: (today: string) => void ran.push(today) }];
    dates.setTimeZone(NY);
    await sched.tickDaily(new Date('2026-07-02T16:00:00Z'), jobs); // the first look, at noon
    await sched.tickDaily(new Date('2026-07-02T16:01:00Z'), jobs);
    dates.setTimeZone('Europe/London');
    await sched.tickDaily(new Date('2026-07-02T16:02:00Z'), jobs);
    expect(ran).toEqual([]);
  });

  it('never repeats a day, or goes back to one, when the zone is changed', async () => {
    const ran: string[] = [];
    const job = { name: 'probe', at: '06:00', run: (today: string) => void ran.push(today) };
    dates.setTimeZone('Asia/Karachi');
    await sched.runDaily(job, new Date('2026-07-02T01:00:00Z')); // 6 AM on the 2nd in Karachi
    dates.setTimeZone(LA);
    await sched.runDaily(job, new Date('2026-07-02T03:00:00Z')); // still the 1st in Los Angeles
    await sched.runDaily(job, new Date('2026-07-02T13:00:00Z')); // 6 AM on the 2nd there: already done
    await sched.runDaily(job, new Date('2026-07-03T13:00:00Z'));
    expect(ran).toEqual(['2026-07-02', '2026-07-03']);
  });
});

describe('autopay and the money', () => {
  async function familyDue(dueDate: string) {
    const admin = caller('admin');
    const fam = await admin.people.familyCreate({ name: 'Ismail' });
    const plan = await admin.billing.feePlanCreate({ name: 'Tuition', amountCents: 5000, cadence: 'monthly' });
    const stu = await admin.people.studentCreate({ familyId: fam.id, fullName: 'Yusuf Ismail', feePlanId: plan.id });
    await admin.billing.generateFamily({ familyId: fam.id, periodKey: dueDate.slice(0, 7), label: 'Tuition', dueDate });
    const { db } = app.dbmod;
    const ts = new Date();
    db.update(families).set({ stripeCustomerId: 'cus_test' }).where(eq(families.id, fam.id)).run();
    db.insert(paymentMethods).values({ id: `pm_${fam.id}`, familyId: fam.id, brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030, isDefault: true, createdAt: ts }).run();
    db.insert(autopayEnrollments).values({ familyId: fam.id, enabled: true, defaultPmId: `pm_${fam.id}`, consentAt: ts, failureCount: 0, nextAttemptAt: null, createdAt: ts, updatedAt: ts }).run();
    return { familyId: fam.id, studentId: stu.id };
  }
  const autopay = () => sched.DAILY_JOBS.find((j) => j.name === 'autopay')!;
  const live = () => app.dbmod.db.select().from(payments).all();

  it('waits for the due date where the school is, instead of charging the evening before', async () => {
    const { familyId } = await familyDue('2026-08-01');
    dates.setTimeZone(LA);
    await sched.runDaily(autopay(), new Date('2026-08-01T05:00:00Z')); // UTC says the 1st; it is 10 PM on 31 July
    expect(charges).toHaveLength(0);
    await sched.runDaily(autopay(), new Date('2026-08-01T13:00:00Z')); // 6 AM on the 1st
    expect(charges).toHaveLength(1);
    expect(ledger.familyBalance(familyId).owedCents).toBe(0);
  });

  it('charges once across each clock change, however often the job is woken', async () => {
    for (const [due, start] of [['2026-03-08', '2026-03-07T00:00:00Z'], ['2026-11-01', '2026-10-31T00:00:00Z']]) {
      const { familyId } = await familyDue(due!);
      dates.setTimeZone(NY);
      charges = [];
      sched._resetDailyForTest();
      for (let h = 0; h < 72; h++) {
        await sched.runDaily(autopay(), new Date(Date.parse(start!) + h * 3_600_000));
        if (h % 5 === 0) sched._resetDailyForTest(); // the container restarted, so nothing is remembered
      }
      expect(charges, due).toHaveLength(1);
      expect(ledger.familyBalance(familyId), due).toMatchObject({ owedCents: 0, creditCents: 0 });
    }
  });

  it('charges once when the zone is changed in the middle of the day', async () => {
    const { familyId } = await familyDue('2026-07-02');
    for (const [tz, at] of [['Asia/Karachi', '2026-07-02T01:00:00Z'], [LA, '2026-07-02T13:00:00Z'], ['Pacific/Auckland', '2026-07-02T18:00:00Z'], ['UTC', '2026-07-03T06:00:00Z']]) {
      dates.setTimeZone(tz!);
      sched._resetDailyForTest();
      await sched.runDaily(autopay(), new Date(at!));
    }
    expect(charges).toHaveLength(1);
    expect(ledger.familyBalance(familyId)).toMatchObject({ owedCents: 0, creditCents: 0 });
  });

  it('records a cash arrangement once for a month, whichever zone it is read in', async () => {
    const { runStanding } = await import('../src/billing/standingPayments');
    const { studentId } = await familyDue('2026-07-01');
    await caller('admin').billing.standingSet({ studentId, channel: 'cash', dayOfMonth: 1, enabled: true });
    dates.setTimeZone('Asia/Karachi');
    runStanding(new Date('2026-06-30T20:00:00Z')); // already the 1st there
    dates.setTimeZone(LA);
    runStanding(new Date('2026-07-01T04:00:00Z')); // still 30 June here
    runStanding(new Date('2026-07-01T14:00:00Z'));
    runStanding(new Date('2026-07-02T14:00:00Z'));
    expect(live()).toHaveLength(1);
  });
});
