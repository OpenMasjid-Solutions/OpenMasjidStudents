// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * "Please check medical consent for these students", across a real upgrade and a real restart.
 *
 * Until 0.54.0 a "No" on the admission form was saved as "Yes". Migration 0046 lists the students that can
 * have happened to. What matters: a new install never sees the notice, an affected one always does, no
 * record is changed for anybody, and "I have checked these" is remembered.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { freshApp, makeCtx } from './harness';
import { auditLog, inquiries, settings, students, type Role } from '../src/db/schema';

type App = Awaited<ReturnType<typeof freshApp>>;
let app: App;
const caller = (role: Role) =>
  app.appRouter.createCaller(makeCtx({ origin: 'lan', session: { role, source: 'local', username: role, userId: `usr_${role}` } }).ctx);
const consentOf = (id: string) => app.dbmod.db.select().from(students).where(eq(students.id, id)).get()!.medicalConsent;

/** Stop the app and start it again on the same database, running whatever migrations are left. */
async function restart() {
  const dataDir = process.env.DATA_DIR!;
  app.dbmod.rawSqlite.close();
  vi.resetModules();
  app = await freshApp({ dataDir });
}

/** A student admitted from a form that said `answers`, with `stored` written to the consent column. */
async function admitted(fullName: string, answers: Record<string, unknown> | null, stored: unknown) {
  const { db } = app.dbmod;
  const plan = await caller('admin').billing.feePlanCreate({ name: `Monthly ${fullName}`, amountCents: 5000, cadence: 'monthly' });
  const s = await caller('admin').people.studentAdd({ fullName, feePlanId: plan.id });
  const id = db.select().from(students).where(eq(students.familyId, s.familyId)).get()!.id;
  db.update(students).set({ medicalConsent: stored as boolean }).where(eq(students.id, id)).run();
  if (answers) {
    const q = await caller('admin').admissions.officeAdd({ childName: fullName, parentName: 'A Parent', email: `${id}@example.org`.toLowerCase() });
    db.update(inquiries).set({ state: 'admitted', studentId: id, submittedPayload: answers }).where(eq(inquiries.id, q.id as string)).run();
  }
  return id;
}

beforeEach(async () => {
  if (app) app.dbmod.rawSqlite.close();
  vi.resetModules();
  app = await freshApp();
  (await import('../src/people/fields')).setEnabledFieldKeys(['medicalConsent']);
});

/** Make this the database of an install that has not had 0046 yet. It and what follows only write settings, so the
 *  rest matches. */
const beforeUpgrade = () => {
  const { rawSqlite } = app.dbmod;
  rawSqlite.exec("DELETE FROM __drizzle_migrations WHERE created_at >= 1788458561835; DELETE FROM settings WHERE key = 'masjid_follow'");
};

describe('a new install', () => {
  it('never shows the notice, even when the office changes a "No" to "Yes" itself', async () => {
    await admitted('Yusuf Ismail', { medicalConsent: 'no' }, true);
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
    await restart();
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
    expect(app.dbmod.db.select().from(settings).where(eq(settings.key, 'consent_check_students')).get()).toBeUndefined();
  });
});

describe('an install upgraded from a version with the bug', () => {
  it('shows nothing when no student is affected', async () => {
    beforeUpgrade();
    await admitted('Bilal Farooqi', { medicalConsent: 'yes' }, true);
    await admitted('Maryam Khan', { medicalConsent: 'no' }, false); // already corrected
    await admitted('Aisha Noor', {}, true); // never asked on the form, set by the office
    await admitted('Omar Said', { medicalConsent: 'yes', allergies: 'wrote "medicalConsent":"no"' }, true);
    await admitted('Zayd Rahman', null, true); // no admission form at all
    await restart();
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
  });

  it('names the affected students, changes no record, and stays gone after a restart once checked', async () => {
    beforeUpgrade();
    const yusuf = await admitted('Yusuf Ismail', { medicalConsent: 'no' }, '0'); // exactly what the old code wrote
    const maryam = await admitted('Maryam Khan', { medicalConsent: 'no' }, '0');
    await admitted('Bilal Farooqi', { medicalConsent: 'yes' }, true);
    await restart();
    const both = [{ id: maryam, fullName: 'Maryam Khan' }, { id: yusuf, fullName: 'Yusuf Ismail' }];
    expect(await caller('admin').admissions.consentCheck()).toEqual(both);
    expect(consentOf(yusuf)).toBe(true); // a person corrects it, never the app

    // Still there after a restart until somebody deals with it.
    await restart();
    expect(await caller('admin').admissions.consentCheck()).toEqual(both);

    // Correcting one record takes that student off by itself.
    await caller('admin').people.studentUpdate({ id: maryam, fields: { medicalConsent: false } });
    expect(await caller('admin').admissions.consentCheck()).toEqual([both[1]]);

    await caller('admin').admissions.consentCheckDismiss({ ids: [yusuf] });
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
    await restart();
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
    expect(consentOf(yusuf)).toBe(true);
    const trail = app.dbmod.db.select().from(auditLog).where(eq(auditLog.action, 'admissions.consentCheckDismiss')).get()!;
    expect(trail).toBeTruthy();
    expect(JSON.stringify(trail)).not.toContain('Yusuf');
  });

  it('is admin only, and waits while the office has the question switched off', async () => {
    beforeUpgrade();
    const id = await admitted('Yusuf Ismail', { medicalConsent: 'no' }, '0');
    await restart();
    await expect(caller('finance').admissions.consentCheck()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(caller('parent').admissions.consentCheckDismiss({ ids: [id] })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const { setEnabledFieldKeys } = await import('../src/people/fields');
    setEnabledFieldKeys([]);
    expect(await caller('admin').admissions.consentCheck()).toEqual([]);
    setEnabledFieldKeys(['medicalConsent']);
    expect(await caller('admin').admissions.consentCheck()).toHaveLength(1);
  });
});
