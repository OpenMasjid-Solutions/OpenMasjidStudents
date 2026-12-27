// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The masjid profile from OpenMasjidOS. The promises: updating changes nothing an office saved or left blank, a
 * new school follows the masjid until it types its own, and money and time never change by themselves.
 */
import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { freshApp, makeCtx } from './harness';
import type { Role } from '../src/db/schema';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const PROFILE = { v: 1, name: 'Masjid An-Noor', address: '1 Main St', timezone: 'America/Toronto', currency: 'cad', email: 'office@noor.test', phone: '555-0100', website: 'https://noor.test', latitude: 1, longitude: 2, hasLogo: true };

type App = Awaited<ReturnType<typeof freshApp>>;
let app: App;
let settings: typeof import('../src/settings');
let platform: typeof import('../src/fabric/platform');
let answer: { status: number; json?: unknown };
let logo: { status: number; type: string; bytes: Buffer };
let asked: { url: string; secret: string | undefined }[];
const realFetch = globalThis.fetch;

const caller = (role: Role = 'admin') =>
  app.appRouter.createCaller(makeCtx({ origin: 'lan', session: { role, source: 'local', username: role, userId: `usr_${role}` } }).ctx);
const get = async () => {
  platform._resetProfileForTest();
  return caller().settings.get();
};

async function start(dataDir?: string) {
  if (app) app.dbmod.rawSqlite.close();
  vi.resetModules();
  app = await freshApp({ fabric: true, dataDir });
  settings = await import('../src/settings');
  platform = await import('../src/fabric/platform');
}

/** Turn this into an install from before the profile existed, then update it. */
async function update() {
  app.dbmod.rawSqlite.exec("DELETE FROM __drizzle_migrations WHERE created_at >= 1788544961835; DELETE FROM settings WHERE key LIKE 'masjid_%'");
  await start(process.env.DATA_DIR!);
}

beforeEach(async () => {
  answer = { status: 200, json: PROFILE };
  logo = { status: 200, type: 'image/png', bytes: PNG };
  asked = [];
  globalThis.fetch = vi.fn(async (input: unknown, init?: { headers?: Record<string, string> }) => {
    const url = String(input);
    asked.push({ url, secret: init?.headers?.['X-OpenMasjid-App-Secret'] });
    if (url.endsWith('/api/fabric/masjid')) return new Response(JSON.stringify(answer.json ?? {}), { status: answer.status });
    if (url.endsWith('/api/public/logo')) return new Response(new Uint8Array(logo.bytes), { status: logo.status, headers: { 'content-type': logo.type } });
    return new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
  await start();
});
afterAll(() => void (globalThis.fetch = realFetch));

describe('updating an install that is already in use', () => {
  it('keeps every saved value, and every box left blank', async () => {
    settings.setSetting('school_name', 'Hifz School');
    settings.setSetting('school_contact', JSON.stringify({ address: '9 Other Rd', phone: '', email: '', website: '', donatePath: '/donate' }));
    settings.setSetting('school_logo', '');
    await update();
    const s = await get();
    expect(s).toMatchObject({ schoolName: 'Hifz School', logo: null, contact: { address: '9 Other Rd', phone: '', email: '', website: '', donatePath: '/donate' }, currency: 'usd', timeZoneChosen: false });
    expect(Object.values(s.masjid!.fields).map((f) => f.follows)).toEqual([false, false, false, false, false, false]);
    expect(s.masjid!.fields.name).toMatchObject({ masjid: 'Masjid An-Noor', own: 'Hifz School' });
  });

  it('counts an install with only an account as in use', async () => {
    app.dbmod.rawSqlite.exec("INSERT INTO users (id, username, password_hash, role, status, created_at, updated_at) VALUES ('u1', 'office', 'x', 'admin', 'active', 0, 0)");
    await update();
    expect((await get()).schoolName).toBe('Our Madrasa');
  });

  it('follows one field when asked, and gives the old value back', async () => {
    settings.setSetting('school_name', 'Hifz School');
    settings.setSetting('school_contact', JSON.stringify({ address: '9 Other Rd', phone: '', email: '', website: '' }));
    await update();
    await get();
    await caller().settings.masjidFollow({ field: 'name', on: true });
    expect(await get()).toMatchObject({ schoolName: 'Masjid An-Noor', contact: { address: '9 Other Rd', phone: '' } });
    await caller().settings.masjidFollow({ field: 'name', on: false });
    expect((await get()).schoolName).toBe('Hifz School');
  });
});

describe('a new install', () => {
  it('follows the masjid, and keeps up when it changes', async () => {
    const s = await get();
    expect(s).toMatchObject({ schoolName: 'Masjid An-Noor', logo: `data:image/png;base64,${PNG.toString('base64')}`, contact: { address: '1 Main St', phone: '555-0100', email: 'office@noor.test', website: 'https://noor.test' } });
    expect(asked[0]).toEqual({ url: 'http://platform.test/api/fabric/masjid', secret: 'test-secret' });
    expect(asked[1]!.secret).toBeUndefined(); // the logo is public, so the secret does not travel with it
    answer.json = { ...PROFILE, name: 'Masjid An-Noor Centre', phone: '' };
    expect(await get()).toMatchObject({ schoolName: 'Masjid An-Noor Centre', contact: { phone: '' } });
  });

  it('does not freeze the other boxes when one of them is saved', async () => {
    const { contact, schoolName } = await get();
    await caller().settings.set({ schoolName, contact: { ...contact, phone: '555-0199' } });
    answer.json = { ...PROFILE, name: 'New Name', address: '2 New St', phone: '555-0111' };
    expect(await get()).toMatchObject({ schoolName: 'New Name', contact: { address: '2 New St', phone: '555-0199' } });
    await caller().settings.masjidFollow({ field: 'phone', on: true });
    expect(settings.getSchoolContact().phone).toBe('555-0111');
  });

  it('keeps a name, a blank and a "no logo" the office chose', async () => {
    await get();
    await caller().settings.set({ schoolName: 'Hifz School', contact: { phone: '' } });
    await caller().settings.logoSet({ dataUri: null });
    expect(await get()).toMatchObject({ schoolName: 'Hifz School', logo: null, contact: { phone: '', address: '1 Main St' } });
  });
});

describe('currency and time zone', () => {
  it('are suggested, never applied, by the profile, by Save or by following everything', async () => {
    const s = await get();
    expect(s.masjid).toMatchObject({ currency: 'cad', timeZone: 'America/Toronto' });
    for (const f of ['name', 'logo', 'address', 'phone', 'email', 'website'] as const) await caller().settings.masjidFollow({ field: f, on: true });
    await caller().settings.set({ schoolName: 'X', contact: { phone: '1' } });
    expect(await get()).toMatchObject({ currency: 'usd', currencyChosen: false, timeZoneChosen: false });
    await expect(caller().settings.masjidFollow({ field: 'currency' as 'name', on: true })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await caller().settings.set({ currency: 'gbp', timeZone: 'Europe/London' });
    expect(await get()).toMatchObject({ currency: 'gbp', timeZone: 'Europe/London' });
  });
});

describe('when OpenMasjidOS has no good answer', () => {
  it('changes nothing: an older version, an error, or not a profile', async () => {
    await get();
    for (const bad of [{ status: 404 }, { status: 500 }, { status: 200, json: [] }, { status: 200, json: { v: 2, name: 'Nope' } }]) {
      answer = bad;
      expect((await get()).schoolName, JSON.stringify(bad)).toBe('Masjid An-Noor');
    }
    globalThis.fetch = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await get()).toMatchObject({ schoolName: 'Masjid An-Noor', logo: expect.stringContaining('image/png') });
  });

  it('offers nothing on an OpenMasjidOS that never had a profile', async () => {
    answer = { status: 404 };
    expect(await get()).toMatchObject({ schoolName: 'Our Madrasa', masjid: null });
  });

  it('keeps the old logo when it cannot be fetched, and refuses one that is not a picture', async () => {
    await get();
    logo.status = 500;
    expect((await get()).logo).toContain('image/png');
    logo = { status: 200, type: 'image/svg+xml', bytes: Buffer.from('<svg onload="alert(1)"/>') };
    expect((await get()).logo).toBeNull();
    logo = { status: 200, type: 'image/png', bytes: Buffer.from('<html>') };
    expect((await get()).logo).toBeNull();
  });
});

describe('who may choose', () => {
  it('is an admin, and it is written down', async () => {
    await get();
    for (const role of ['finance', 'parent'] as const) await expect(caller(role).settings.masjidFollow({ field: 'name', on: false }), role).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await caller().settings.masjidFollow({ field: 'name', on: false });
    expect(app.dbmod.rawSqlite.prepare("SELECT detail FROM audit_log WHERE action = 'settings.masjidFollow'").all()).toHaveLength(1);
  });
});
