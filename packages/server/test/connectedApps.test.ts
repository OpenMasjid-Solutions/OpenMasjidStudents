// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * What the donation site and kiosk are told, what they tell us, and what the office and parents then see
 * (0.54.0): the honest `enabled`, the advertised Stripe account, the live status rows and the pay page. Plus
 * the two platform facts the screens show: whether email really works, and where the dashboard is.
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { freshApp, makeCtx } from './harness';
import { feePlans, families, settings, studentFees, students } from '../src/db/schema';
import type { Role } from '../src/db/schema';

let app: Awaited<ReturnType<typeof freshApp>>;
let http: FastifyInstance;
let apps: typeof import('../src/settings/connectedApps');
let settingsMod: typeof import('../src/settings');
let platform: typeof import('../src/fabric/platform');
const ctxFor = (role: Role, origin: 'lan' | 'tunnel' = 'lan', headers: Record<string, string> = {}) => {
  const { ctx } = makeCtx({ origin, session: { role, source: 'local', username: role, userId: `usr_${role}` }, platformVouched: true });
  Object.assign(ctx.req.headers, headers);
  return ctx;
};
const caller = (role: Role) => app.appRouter.createCaller(ctxFor(role));

beforeAll(async () => {
  app = await freshApp({ fabric: true });
  apps = await import('../src/settings/connectedApps');
  settingsMod = await import('../src/settings');
  platform = await import('../src/fabric/platform');
  const { registerFabricProvider } = await import('../src/fabric/provider');
  http = Fastify();
  registerFabricProvider(http);
  await http.ready();
});
beforeEach(() => {
  const { db } = app.dbmod;
  for (const t of [studentFees, feePlans, students, families, settings]) db.delete(t).run();
  apps._resetConnectedAppsForTest();
  platform._resetMailStatusForTest();
});
afterEach(() => vi.unstubAllGlobals());

const info = async (body: Record<string, unknown> = {}, from: string | null = 'kiosk', secret = 'test-secret') =>
  http.inject({ method: 'POST', url: '/fabric/billing/info', headers: { 'content-type': 'application/json', 'x-openmasjid-app-secret': secret, ...(from ? { 'x-openmasjid-caller-app': from } : {}) }, payload: JSON.stringify({ v: 2, ...body }) });
async function student() {
  const admin = caller('admin');
  const fam = await admin.people.familyCreate({ name: 'Ismail' });
  const plan = await admin.billing.feePlanCreate({ name: 'Tuition', amountCents: 5000, cadence: 'monthly' });
  return admin.people.studentCreate({ familyId: fam.id, fullName: 'Yusuf Ismail', feePlanId: plan.id });
}

describe('info', () => {
  it('is only ready with the switch on AND an active student', async () => {
    expect((await info()).json().enabled).toBe(false); // nobody to pay for
    const s = await student();
    expect((await info()).json().enabled).toBe(true);
    await caller('admin').settings.set({ externalPayments: false });
    expect((await info()).json().enabled).toBe(false);
    await caller('admin').settings.set({ externalPayments: true });
    app.dbmod.db.update(students).set({ status: 'withdrawn' }).where(eq(students.id, s.id)).run();
    expect((await info()).json().enabled).toBe(false);
  });

  it('names the vault account tuition belongs in, never a key, and stays v2 without one', async () => {
    const before = (await info()).json();
    expect(before.v).toBe(2);
    expect(before).not.toHaveProperty('stripeAccountId');
    settingsMod.setChosenStripeAccount('acct_vault_1');
    const r = await info();
    expect(r.json()).toMatchObject({ v: 2, stripeAccountId: 'acct_vault_1' });
    expect(r.body).not.toMatch(/sk_|pk_/);
  });

  it('never fails over a campaign it cannot read', async () => {
    for (const campaign of [{ state: 'paused' }, 'live', { state: 'live', payUrl: 7 }, null]) expect((await info({ campaign })).statusCode, JSON.stringify(campaign)).toBe(200);
  });
});

describe('connected apps', () => {
  const row = async (app_: string) => (await caller('admin').settings.connectedApps()).apps.find((a) => a.app === app_)?.status ?? null;

  it('shows who called, when, and what they said', async () => {
    expect(await row('kiosk')).toBeNull();
    await info({ campaign: { state: 'live' } });
    expect(await row('kiosk')).toMatchObject({ state: 'live', payUrl: null });
    expect(Date.now() - (await row('kiosk'))!.lastSeenAt).toBeLessThan(5000);
    expect(await row('donations')).toBeNull();
    await info({ campaign: { state: 'hidden' } });
    expect((await row('kiosk'))!.state).toBe('hidden');
    await info(); // a call that says nothing keeps what was last said
    expect((await row('kiosk'))!.state).toBe('hidden');
    apps._resetConnectedAppsForTest(); // a restart
    expect((await row('kiosk'))!.state).toBe('hidden');
  });

  it('counts an app that has not been updated yet as connected', async () => {
    await info({}, 'donations');
    expect(await row('donations')).toMatchObject({ state: null });
  });

  it('believes only the platform about who is calling, and only the two apps it knows', async () => {
    expect((await info({ campaign: { state: 'live' } }, 'kiosk', 'wrong')).statusCode).toBe(401);
    await info({ campaign: { state: 'live' } }, 'display');
    await info({ campaign: { state: 'live' } }, null);
    expect(await row('kiosk')).toBeNull();
    await expect(caller('finance').settings.connectedApps()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('sends parents to the page the donation site reported, unless the office typed one', async () => {
    const payUrl = 'https://donate.masjid.test/tuition/';
    settingsMod.setSchoolContact({ website: 'https://masjid.test' });
    expect(settingsMod.donationUrl()).toBe('masjid.test');
    await info({ campaign: { state: 'live', payUrl } }, 'kiosk');
    expect(settingsMod.donationUrl()).toBe('masjid.test'); // a kiosk is not a web page
    await info({ campaign: { state: 'live', payUrl } }, 'donations');
    expect(settingsMod.donationUrl()).toBe('donate.masjid.test/tuition');
    settingsMod.setSchoolContact({ donatePath: '/give' });
    expect(settingsMod.donationUrl()).toBe('masjid.test/give');
    settingsMod.setSchoolContact({ donatePath: '' });
    await info({ campaign: { state: 'hidden', payUrl } }, 'donations');
    expect(settingsMod.donationUrl()).toBe('masjid.test');
    apps.noteConsumer('donations', { state: 'live', payUrl }, Date.now() - 8 * 86_400_000);
    expect(settingsMod.donationUrl()).toBe('masjid.test'); // not confirmed for a week
  });

  it('takes only an address a parent could open from home', () => {
    expect(apps.publicPayUrl('https://give.masjid.test/tuition')).toBe('https://give.masjid.test/tuition');
    for (const bad of ['http://give.masjid.test', 'javascript:alert(1)', 'https://192.168.1.5/x', 'https://localhost/x', 'https://box.local/x', 'https://[::1]/x', 'https://u:p@masjid.test/', 'https://masjid.test/?token=abc', 'https://masjid.test/#x', 'nonsense', `https://masjid.test/${'a'.repeat(400)}`, 5, undefined])
      expect(apps.publicPayUrl(bad), String(bad)).toBeNull();
  });
});

describe('whether email really works', () => {
  const answer = (probe: Response | (() => Response), send?: unknown) =>
    vi.stubGlobal('fetch', async (url: string, init?: { method?: string }) => {
      if (!String(url).endsWith('/api/fabric/email')) return new Response('{}');
      return init?.method === 'POST' ? new Response(JSON.stringify(send)) : typeof probe === 'function' ? probe() : probe;
    });
  const status = async () => (await caller('admin').settings.linkStatus()).mail;

  it('does not claim it does until something says so', async () => {
    answer(() => new Response('', { status: 404 }), { sent: false, reason: 'not_configured' }); // an OpenMasjidOS that cannot say
    expect(await status()).toBe('unknown');
    await platform.sendPlatformEmail('a@b.test', 's', 't');
    expect(await status()).toBe('not-configured');
    const { mailAvailable } = await import('../src/mail/notify');
    expect(mailAvailable()).toBe(true); // still tried: one old refusal must not switch email off for good
    answer(() => new Response('', { status: 404 }), { sent: true });
    await platform.sendPlatformEmail('a@b.test', 's', 't');
    expect(await status()).toBe('ready');
  });

  it('believes OpenMasjidOS when it says', async () => {
    const { mailAvailable } = await import('../src/mail/notify');
    answer(() => new Response(JSON.stringify({ v: 1, configured: false })));
    expect(await status()).toBe('not-configured');
    expect(mailAvailable()).toBe(false);
    platform._resetMailStatusForTest();
    answer(() => new Response(JSON.stringify({ v: 1, configured: true })));
    expect(await status()).toBe('ready');
    expect(mailAvailable()).toBe(true);
  });
});

describe('the way to the OpenMasjidOS dashboard', () => {
  const url = (role: Role, origin: 'lan' | 'tunnel', host: string) => app.appRouter.createCaller(ctxFor(role, origin, { host })).settings.dashboardUrl();

  it('is an address this browser can open, at home and away', async () => {
    expect(await url('admin', 'lan', '192.168.1.5:8360')).toEqual({ url: 'http://192.168.1.5/' });
    expect(await url('admin', 'tunnel', 'masjid.test')).toEqual({ url: 'https://masjid.test/' });
    expect(await url('admin', 'lan', 'bad host/"><script>')).toEqual({ url: null });
  });

  it('is refused to finance and parents', async () => {
    for (const role of ['finance', 'parent'] as const) await expect(url(role, 'lan', '192.168.1.5'), role).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('the look of the page before it is drawn', () => {
  it('carries the last known look, and nothing that could run', async () => {
    const { renderShell, _setAppearanceForTest } = await import('../src/http/appearance');
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 503 }));
    _setAppearanceForTest({ theme: 'light', accent: 'gold', style: 'plain', wallpaper: '</script><script>alert(1)', wallpaperImage: 'data:image/png;base64,AAAA' });
    const html = renderShell('<html><head></head></html>', '/students');
    expect(html).toContain('<base href="/students/">');
    expect(html).toContain('({"theme":"light","accent":"gold","style":"plain"})</script>');
    expect(html).not.toMatch(/alert|AAAA/);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    _setAppearanceForTest(null);
    expect(renderShell('<head></head>', '')).toContain('({})</script>');
  });
});
