// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * In-process schedulers (CLAUDE.md §7, §13.3, §11.4). The daily autopay run + the daily Stripe
 * reconciliation safety net. Best-effort — a failed tick logs and the next tick recovers (the
 * autopay due-date query and reconciliation are both stateless/idempotent). A standalone install runs only
 * the jobs that need no platform. Every hour below is on the SCHOOL'S clock (settings/dates.ts).
 */
import { Cron } from 'croner';
import { fabricConfigured } from '../config';
import { makeLog } from '../logger';
import { getTimeZone, localDay, localTime } from '../settings/dates';
import { alertAutopayProblem, autopayDue, runAutopay, runAutopayNotice, runCardExpiryNotice } from './autopay';
import { reconcile } from './reconcile';
import { refreshMailStatus, refreshMasjidProfile, refreshSiteInfo } from '../fabric/platform';
import { writeSnapshot } from '../db/snapshot';
import { runAutoInvoice } from '../billing/autoInvoice';
import { runPastDue } from '../billing/pastDue';
import { runStanding } from '../billing/standingPayments';
import { pruneWhatsappLog, refreshWhatsAppStatus, refreshWhatsappOutcomes } from '../whatsapp';
import { checkSuspectWindows } from '../whatsapp/suspect';

const log = makeLog('scheduler');
let started = false;
/** For the every-few-minutes jobs. On a server whose `TZ` has clock changes, croner can spin in the hour that repeats. */
const UTC = { timezone: 'UTC' };

/**
 * RECONCILE, THEN CHARGE. A parent who paid and closed the tab is recorded only by reconciliation, so
 * charging first would take the same bill twice. If Stripe could not be fully read, nobody is charged
 * today: a day late is fixable and a double charge is not. The office is told only if somebody was due.
 */
export async function reconcileThenAutopay(today: string): Promise<{ attempted: number }> {
  const r = await reconcile(reconcileActor);
  if (!r.ok || !r.complete) {
    const due = autopayDue(today).map((d) => d.familyId);
    log.error('autopay skipped — reconciliation did not finish', { due: due.length });
    if (due.length) alertAutopayProblem(due);
    return { attempted: 0 };
  }
  return runAutopay(today, r.unrecordedFamilyIds);
}

const reconcileActor = { userId: null, role: 'system', name: 'reconciliation' };

export interface DailyJob {
  name: string;
  /** `HH:MM` on the SCHOOL'S clock. */
  at: string;
  /** Every output of this job is an email or a Stripe call, so without the platform there is nothing to run. */
  needsFabric?: boolean;
  run: (today: string) => void | Promise<void>;
}

/**
 * THE DAY'S WORK, and the order is the point: bills, then cash arrangements, then cards, then the check with
 * Stripe, then chasing. Each step assumes the one above it has run.
 */
export const DAILY_JOBS: DailyJob[] = [
  // The job itself decides whether today is the configured day, whether the month is inside the school year,
  // and whether it already ran for this period, so a missed day is caught up. Pure local billing: a
  // standalone install gets it too.
  {
    name: 'auto invoice',
    at: '02:00',
    run: () => {
      const r = runAutoInvoice();
      if (r.ran) log.info('auto invoice run', { periodKey: r.periodKey, created: r.created });
    },
  },
  /**
   * STANDING PAYMENTS (0.51.0-dev.15): the offline arrangements an office set up, cash on the first or a
   * monthly bank transfer. BEFORE autopay and the past-due chase: a family with a cash arrangement must be
   * recorded as paid before their card is charged or anybody chases them. Pure local billing, like the above.
   */
  {
    name: 'standing payments',
    at: '05:00',
    run: () => {
      const r = runStanding();
      if (r.recorded) log.info('standing payments run', { recorded: r.recorded, skipped: r.skipped });
    },
  },
  // Catch up with Stripe, then charge every autopay-ON family whatever is still due.
  {
    name: 'autopay',
    at: '06:00',
    needsFabric: true,
    run: async (today) => {
      const r = await reconcileThenAutopay(today);
      log.info('autopay run complete', { attempted: r.attempted });
    },
  },
  // Reconcile AGAIN, an hour after autopay: it settles any of this morning's charges whose outcome was
  // unclear, so nobody who has paid is chased at 08:00 (§11.4).
  {
    name: 'reconcile',
    at: '07:00',
    needsFabric: true,
    run: async () => {
      const r = await reconcile(reconcileActor);
      if (r.ok) log.info('reconcile run complete', { scanned: r.scanned, recorded: r.recorded });
    },
  },
  // The job itself decides whether anything is overdue, whether the grace period has passed, and whether
  // each household is due another reminder, so a missed day costs nothing.
  {
    name: 'past due',
    at: '08:00',
    needsFabric: true,
    run: async (today) => {
      await runPastDue(today);
    },
  },
  // "We'll charge your card on Tuesday" (0.50.0). AFTER the autopay run, deliberately: a household charged
  // this morning must not then be told a charge is coming, and the notice looks three days ahead so the two
  // never describe the same invoice. On the FIRST of the month it also warns about a card about to expire,
  // which is the whole of that job's idempotency: at most two notices per card, never a daily nag.
  {
    name: 'autopay notices',
    at: '09:00',
    needsFabric: true,
    run: async (today) => {
      await runAutopayNotice(today);
      if (today.endsWith('-01')) await runCardExpiryNotice(today);
    },
  },
];

/** The last school day each job ran for. */
const lastRan = new Map<string, string>();

/**
 * Run a job at most ONCE per school day, and never for a day before one it has already done.
 *
 * Changing the time zone can bring 6 o'clock round twice in one morning, or take the calendar back a day. The
 * money has guards of its own (`autopay_runs` is UNIQUE on family and day); this also stops a second message.
 */
export async function runDaily(job: DailyJob, now = new Date()): Promise<void> {
  const today = localDay(now);
  const last = lastRan.get(job.name);
  if (last && today <= last) return;
  lastRan.set(job.name, today);
  try {
    await job.run(today);
  } catch (e) {
    log.error(`${job.name} run failed`, { error: (e as Error).message });
  }
}

let lastTick: Date | null = null;

/**
 * Start every job whose time has come since the last look, on the school's clock. Called once a minute.
 *
 * Not croner's own `timezone` option: in the hour that repeats when the clocks go back it can answer with a
 * time already past (and spin), or miss a 2 AM job for the night. Asking "has 02:00 gone by?" also covers the
 * night 02:00 does not exist. The first look after a restart starts nothing: a restart at noon must not send
 * the morning's messages again.
 */
export function tickDaily(now = new Date(), jobs: DailyJob[] = DAILY_JOBS): Promise<void[]> {
  const since = lastTick ?? now;
  lastTick = now;
  const today = localDay(now);
  const stamp = (at: Date) => `${localDay(at)} ${localTime(at)}`;
  const due = jobs.filter((j) => (!j.needsFabric || fabricConfigured()) && stamp(since) < `${today} ${j.at}` && `${today} ${j.at}` <= stamp(now));
  return Promise.all(due.map((j) => runDaily(j, now)));
}

/** For tests: forget what has run. */
export function _resetDailyForTest(): void {
  lastTick = null;
  lastRan.clear();
}

export function startSchedulers(): void {
  if (started) return;

  // The DB snapshot is scheduled FIRST and deliberately OUTSIDE the fabricConfigured() guard below.
  // It protects the data whether or not the platform is wired in — and a standalone install is
  // arguably the one that most needs it, since nobody else is looking after its data. Every 30
  // minutes; a snapshot is a read transaction, so writers are unaffected.
  new Cron('*/30 * * * *', UTC, () => {
    const r = writeSnapshot();
    if (!r.ok) log.warn('db snapshot failed', { error: r.error });
  });
  // Take one at boot too, so a container that is restarted more often than every 30 minutes still
  // leaves a usable snapshot on the volume.
  const first = writeSnapshot();
  if (!first.ok) log.warn('initial db snapshot failed', { error: first.error });

  // Bills, autopay, reminders: DAILY_JOBS.
  void tickDaily();
  setInterval(() => void tickDaily(), 60_000);
  log.info('daily jobs scheduled', { timezone: getTimeZone() });

  if (!fabricConfigured()) {
    started = true;
    log.info('schedulers started (standalone — snapshot, invoices and standing payments only)');
    return;
  }
  started = true;
  // Every 15 minutes — re-ask the platform for our public URL (manifest `domain: true`). It changes
  // when an admin turns on Remote access, renames the path, or sets a custom domain, and an invite
  // minted with a stale base is a dead link in someone's inbox. Cheap, fail-soft, no PII.
  new Cron('*/15 * * * *', UTC, async () => {
    await refreshSiteInfo();
    await refreshMailStatus();
    await refreshMasjidProfile();
  });
  void refreshMailStatus();
  void refreshMasjidProfile();
  // Every 15 minutes — re-ask whether WhatsApp can send (0.50.0). The gateway is a linked PHONE: it
  // goes offline when the handset does, it can be unlinked, and the number can be restricted, none of
  // which produces an event we would hear about. Keeping the answer warm means a send never pays for a
  // status hop and the settings screen tells the truth without an admin pressing anything.
  new Cron('*/15 * * * *', UTC, async () => {
    await refreshWhatsAppStatus();
  });
  // …and once at boot. A cron's first tick is a quarter of an hour away, and until it came the cache
  // was cold — which the settings screen read as "not ready" and used to gray out the Send-a-test
  // button on an install that was working perfectly (0.50.0-dev.4).
  void refreshWhatsAppStatus();
  // Every 15 minutes — ask what became of the messages still sitting at `queued` (0.51.0, needs
  // OpenMasjidOS 0.51.1+). This was FIVE, to beat a shared 200-record ring that a single invoice run
  // could fill on its own; the platform made it 500 per app kept for 24 hours (0.51.1-dev.8), and a
  // day of our traffic is capped at 60 messages, so the race is gone and a quarter of an hour is the
  // right trade for an admin refreshing a log. It no-ops in one cheap check when the platform cannot
  // report outcomes at all.
  new Cron('*/15 * * * *', UTC, async () => {
    try {
      await refreshWhatsappOutcomes();
    } catch (e) {
      log.warn('whatsapp outcome refresh failed', { error: (e as Error).message });
    }
  });
  /**
   * HOURLY — "was the platform wrong about anything it told us it sent?" (platform 0.51.2).
   *
   * A masjid's WhatsApp link can expire on its own; until 0.51.2 nobody noticed, and messages were
   * reported `sent` and delivered nowhere for over a day. The platform now spots it in about ten
   * minutes and hands back the windows it was wrong about — so this asks, and re-labels our own rows
   * so the office's queue log stops asserting a delivery it cannot vouch for (whatsapp/suspect.ts).
   *
   * HOURLY IS THE RIGHT CADENCE, and deliberately not tighter. The read is cheap and on the platform's
   * 600/min READ budget rather than our send budget, so frequency costs us no messages — but there is
   * nothing to act on faster: the platform needs its own ~10 minutes to notice, the answer is almost
   * always an empty array, and what it feeds is a banner a person reads, not an automatic resend.
   * Polling right after a batch send would be worse than useless, since the window would not exist yet.
   */
  new Cron('7 * * * *', UTC, async () => {
    try {
      await checkSuspectWindows();
    } catch (e) {
      log.warn('whatsapp suspect check failed', { error: (e as Error).message });
    }
  });
  // …and once at boot, which is the case that matters: a container restarted after an outage is exactly
  // when there is a window waiting, and the first cron tick could be an hour away.
  void checkSuspectWindows().catch(() => {});

  // Weekly — trim the WhatsApp queue log. It is an operational trail, not a record anybody bills from
  // (and it holds no message bodies), so an install running for years should not carry every line.
  new Cron('0 3 * * 0', UTC, () => {
    try {
      const removed = pruneWhatsappLog();
      if (removed) log.info('whatsapp log pruned', { removed });
    } catch (e) {
      log.warn('whatsapp log prune failed', { error: (e as Error).message });
    }
  });
  log.info('schedulers started');
}
