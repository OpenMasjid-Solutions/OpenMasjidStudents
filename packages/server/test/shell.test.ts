// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The staff top bar's data (`settings.shell`). It must never fail a page, and never show finance another app. */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { freshApp, makeCtx } from './harness';
import type { Role } from '../src/db/schema';

const APPS = [
  { id: 'display', name: 'Display', running: true },
  { id: 'students', name: 'Students', running: true },
  { id: 'kiosk', name: 'Kiosk', running: false },
];
const CLOCK = { show: true, hour24: true, timezone: '' };
let app: Awaited<ReturnType<typeof freshApp>>;
let platform: typeof import('../src/fabric/platform');
let reply: () => Response | Promise<Response>;
let fetched: ReturnType<typeof vi.fn>;

const shell = (role: Role = 'admin', origin: 'lan' | 'tunnel' = 'lan', platformVouched = true) =>
  app.appRouter.createCaller(makeCtx({ origin, platformVouched, session: { role, source: 'local', username: role, userId: `usr_${role}` } }).ctx).settings.shell();
const json = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status });
/** Let the 15-second cache run out. */
const later = () => vi.setSystemTime(Date.now() + 16_000);

beforeAll(async () => {
  app = await freshApp({ fabric: true });
  platform = await import('../src/fabric/platform');
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  platform._resetShellForTest();
  reply = json({ v: 1, masjidName: 'Masjid An-Noor', timezone: 'America/Toronto', style: 'plain', clock: CLOCK, apps: APPS });
  fetched = vi.fn(async () => reply());
  vi.stubGlobal('fetch', fetched);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('settings.shell', () => {
  it('lists the installed apps, marks this one, and asks with our own secret', async () => {
    expect(await shell()).toEqual({ name: 'Masjid An-Noor', style: 'plain', clock: CLOCK, apps: APPS.map((a) => ({ ...a, self: a.id === 'students' })) });
    expect(fetched.mock.calls[0]).toMatchObject(['http://platform.test/api/fabric/shell', { headers: { 'X-OpenMasjid-App-Secret': 'test-secret' }, redirect: 'error' }]);
  });

  it('asks once for many pages at once, and again after the cache runs out', async () => {
    await Promise.all([shell(), shell(), shell()]);
    await shell();
    expect(fetched).toHaveBeenCalledTimes(1);
    later();
    await shell();
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('is an empty list on an OpenMasjidOS too old to have it', async () => {
    await shell();
    later();
    reply = json({ error: 'Not found' }, 404);
    expect((await shell()).apps).toEqual([]);
  });

  it('keeps the last list when there is no answer, or a broken one', async () => {
    await shell();
    for (const bad of [() => Promise.reject(new Error('down')), json({}, 500), json({ v: 2, apps: [] }), json({ v: 1, apps: 'x' }), () => new Response('<html>')]) {
      later();
      reply = bad;
      expect((await shell()).apps).toHaveLength(3);
    }
  });

  it('drops an entry it cannot trust in a link', async () => {
    reply = json({ v: 1, apps: [null, 7, { id: '../evil', name: 'x', running: true }, { id: 'ok', name: ' ' }, { id: 'fine', name: 'Fine', running: 'yes' }] });
    expect((await shell()).apps).toEqual([{ id: 'fine', name: 'Fine', running: false, self: false }]);
  });

  it('gives finance the same bar and no apps', async () => {
    for (const origin of ['lan', 'tunnel'] as const) expect(await shell('finance', origin)).toEqual({ name: 'Masjid An-Noor', style: 'plain', clock: CLOCK, apps: [] });
  });

  it('shows no name when OpenMasjidOS has none: the school’s own is never put in its place', async () => {
    for (const masjidName of ['', '  ', 7, undefined]) {
      reply = json({ v: 1, masjidName, apps: [] });
      expect((await shell()).name).toBe('');
      later();
    }
  });

  it('has no style or clock from a version that sends none, and checks what it is sent', async () => {
    reply = json({ v: 1, apps: [] });
    expect(await shell()).toMatchObject({ style: null, clock: null });
    later();
    reply = json({ v: 1, style: 'neon', clock: { show: false, hour24: 'yes', timezone: 5 }, apps: [] });
    expect(await shell()).toMatchObject({ style: null, clock: { show: false, hour24: false, timezone: '' } });
  });

  it('follows the origin policy: no parents, and no admin password session from outside', async () => {
    await expect(shell('parent')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(shell('admin', 'tunnel', false)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect((await shell('admin', 'tunnel', true)).apps).toHaveLength(3);
  });
});

describe('without OpenMasjidOS', () => {
  it('answers with the school’s name and no apps', async () => {
    app.dbmod.rawSqlite.close();
    vi.resetModules();
    app = await freshApp();
    expect(await shell()).toEqual({ name: 'Our Madrasa', style: null, clock: null, apps: [] });
    expect(fetched).not.toHaveBeenCalled();
  });
});
