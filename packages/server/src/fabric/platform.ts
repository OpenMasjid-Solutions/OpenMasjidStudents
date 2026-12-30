// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Talking TO the OpenMasjidOS platform (CLAUDE.md §12 SSO fast-path). Server-to-server
 * only. The env (base URL + our per-app secret) is read from config, which reads it
 * every process start and never persists it (restore-resilient). All calls fail soft:
 * if the platform is unreachable, the app falls back to local login.
 */
import { config, fabricConfigured } from '../config';
import { parseLogoDataUri } from '../settings';
import { makeLog } from '../logger';
import { readProfile, saveMasjidProfile } from '../settings/masjidProfile';

/** Platform-call outcomes only — never a request/response body, so no PII and no secrets (§14). */
const log = makeLog('platform');

export interface PlatformProbe {
  /** false only if we tried to reach the platform and could not. */
  reachable: boolean;
  /** Present iff the platform confirms an authenticated dashboard session. */
  username?: string;
}

/**
 * SSO fast-path: forward the visitor's `omos_session` cookie to the platform's
 * session endpoint with our app secret. On {authenticated:true} the caller mints a
 * short-lived local admin session. `username` is an identity signal only — treated as
 * untrusted display text by the caller (§12). ~4s timeout; no redirects.
 */
export async function probePlatformSession(cookieHeader: string | undefined): Promise<PlatformProbe> {
  if (!fabricConfigured()) return { reachable: false };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${config.omosBaseUrl}/api/auth/session`, {
      method: 'GET',
      headers: {
        'X-OpenMasjid-App-Secret': config.omosAppSecret,
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) return { reachable: true };
    const body = (await res.json()) as { authenticated?: boolean; username?: unknown };
    if (body.authenticated === true) {
      return { reachable: true, username: typeof body.username === 'string' ? body.username : undefined };
    }
    return { reachable: true };
  } catch {
    return { reachable: false };
  }
}

/** A non-secret reference to a Stripe account in the OS vault, for the in-app picker. */
export interface StripeAccountRef {
  id: string;
  label: string;
}

/**
 * List the masjid's Stripe accounts from the OS vault (id + label only, NEVER keys) so the admin can
 * pick which one tuition charges go through — the recommended pattern that keeps install one-click
 * (§10). Server→server, fail-soft → [] when the Fabric isn't configured, the platform is unreachable,
 * or it's an older platform without the endpoint. Never throws.
 */
export async function fetchStripeAccounts(): Promise<StripeAccountRef[]> {
  return (await listStripeAccounts()) ?? [];
}

/** The same list, but `null` when the platform could not be asked: "no accounts" and "no answer" are not the
 *  same thing to a check about to charge somebody (payments/stripe.ts `tuitionAccounts`). */
export async function listStripeAccounts(): Promise<StripeAccountRef[] | null> {
  if (!fabricConfigured()) return [];
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/stripe/accounts`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const j = (await res.json().catch(() => null)) as { accounts?: unknown } | null;
    if (!Array.isArray(j?.accounts)) return null;
    return j.accounts
      .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object' && typeof (a as { id?: unknown }).id === 'string')
      .map((a) => ({ id: String(a.id), label: typeof a.label === 'string' && a.label ? a.label.slice(0, 80) : String(a.id) }));
  } catch {
    return null;
  }
}

// ── Our public address (manifest `domain: true`) ─────────────────────────────
/**
 * `GET /api/fabric/site` is the LIVE source of truth for our public URL; `OPENMASJID_PUBLIC_URL` is
 * only a convenience mirror the platform writes at install time, and it is empty until an admin
 * actually exposes the app. Invite and reset links are useless without an absolute, off-network URL,
 * so we ask the platform rather than trusting the mirror alone.
 *
 * Cached, because link minting is synchronous and must not await a network hop.
 */
export interface SiteInfo {
  enabled: boolean;
  publicUrl: string;
  basePath: string;
}

let siteCache: { at: number; info: SiteInfo } | null = null;
const SITE_TTL_MS = 60_000;

/** Refresh the cached site info. Called on boot and by the scheduler; safe to call any time. */
export async function refreshSiteInfo(): Promise<SiteInfo | null> {
  if (!fabricConfigured()) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/site`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    // 403 = we didn't declare `domain: true`, or the platform predates the endpoint. Either way the
    // env mirror is all we have; don't cache a failure as "no public URL".
    if (!res.ok) return null;
    const j = (await res.json().catch(() => null)) as { enabled?: unknown; publicUrl?: unknown; basePath?: unknown } | null;
    if (!j) return null;
    const info: SiteInfo = {
      enabled: j.enabled === true,
      publicUrl: typeof j.publicUrl === 'string' ? j.publicUrl : '',
      basePath: typeof j.basePath === 'string' ? j.basePath : '',
    };
    siteCache = { at: Date.now(), info };
    return info;
  } catch {
    return null;
  }
}

/** The cached public URL, or '' when we've never learned one. Sync — never blocks. */
export function cachedPublicUrl(): string {
  if (!siteCache) return '';
  // A stale value is still far better than none for minting a link; we just stop trusting it as
  // "definitely current" and let the scheduler refresh it.
  return siteCache.info.publicUrl;
}

// ── The masjid profile ───────────────────────────────────────────────────────
let profileAskedAt = 0;
const PROFILE_TTL_MS = 60_000;

/**
 * Ask for the masjid's name, logo and contact details (`GET /api/fabric/masjid`) and keep the answer. No answer,
 * or an OpenMasjidOS too old to have a profile (404), changes nothing: the last good copy stays in use.
 */
export async function refreshMasjidProfile(): Promise<void> {
  if (!fabricConfigured() || Date.now() - profileAskedAt < PROFILE_TTL_MS) return;
  profileAskedAt = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  const ask = (path: string, headers: Record<string, string> = {}) => fetch(`${config.omosBaseUrl}${path}`, { headers, signal: ctrl.signal, redirect: 'error' });
  try {
    const res = await ask('/api/fabric/masjid', { 'X-OpenMasjid-App-Secret': config.omosAppSecret });
    const body = res.ok ? ((await res.json()) as { v?: unknown }) : null;
    const profile = body?.v === 1 ? readProfile(body) : null;
    if (!profile) return;
    let logo: string | null | undefined = profile.hasLogo ? undefined : null;
    if (profile.hasLogo) {
      // Checked by its bytes wherever it is used, so a wrong content type can only mean no logo.
      const img = await ask('/api/public/logo').catch(() => null);
      const type = img?.headers.get('content-type')?.split(';')[0]?.trim();
      if (img?.ok && type) {
        const uri = `data:${type};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}`;
        logo = parseLogoDataUri(uri) ? uri : null; // too big, or a kind we do not print
      }
    }
    saveMasjidProfile(profile, logo);
  } catch {
    /* offline or slow */
  } finally {
    clearTimeout(timer);
  }
}

export function _resetProfileForTest(): void {
  profileAskedAt = 0;
}

// ── Email via the platform (manifest `email: true`) ───────────────────────────
/**
 * The dashboard's address as THIS browser can open it, or null when there is none. `omosBaseUrl` is the
 * address this container uses, which no phone can reach, so only its scheme and port are borrowed.
 */
export function dashboardUrl(headers: Record<string, string | string[] | undefined>, origin: 'lan' | 'tunnel'): string | null {
  if (!fabricConfigured()) return null;
  const host = String(headers['x-forwarded-host'] ?? headers.host ?? '').split(',')[0]!.trim();
  try {
    const here = new URL(`https://${host}`);
    if (origin === 'tunnel') return `https://${here.host}/`; // the remote dashboard is at the root of our own address
    const os = new URL(config.omosBaseUrl);
    return `${os.protocol}//${here.hostname}${os.port ? `:${os.port}` : ''}/`;
  } catch {
    return null;
  }
}

/** One installed app, as the top bar draws it. `self` is this app. */
export interface ShellApp {
  id: string;
  name: string;
  running: boolean;
  self: boolean;
}
/** What OpenMasjidOS's own top bar shows. `style` and `clock` are null on a version that does not send them. */
export interface Shell {
  masjidName: string;
  style: 'colorful' | 'plain' | null;
  /** `timezone` is '' for the browser's own. */
  clock: { show: boolean; hour24: boolean; timezone: string } | null;
  apps: ShellApp[];
}
const NO_SHELL: Shell = { masjidName: '', style: null, clock: null, apps: [] };
const SHELL_TTL_MS = 15_000;
let shell = NO_SHELL;
let shellAskedAt = 0;
let shellAsking: Promise<Shell> | null = null;

function readShell(raw: unknown): Shell | null {
  const body = raw as { v?: unknown; masjidName?: unknown; style?: unknown; clock?: unknown; apps?: unknown } | null;
  if (body?.v !== 1 || !Array.isArray(body.apps)) return null;
  const self = config.omosAppId || 'students';
  const clock = body.clock && typeof body.clock === 'object' ? (body.clock as Record<string, unknown>) : null;
  const apps = (body.apps as unknown[]).slice(0, 50).flatMap((a) => {
    const { id, name, running } = (a ?? {}) as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(id) || typeof name !== 'string' || !name.trim()) return [];
    return [{ id, name: name.trim().slice(0, 60), running: running === true, self: id === self }];
  });
  return {
    masjidName: typeof body.masjidName === 'string' ? body.masjidName.trim().slice(0, 120) : '',
    style: body.style === 'colorful' || body.style === 'plain' ? body.style : null,
    clock: clock && { show: clock.show !== false, hour24: clock.hour24 === true, timezone: typeof clock.timezone === 'string' ? clock.timezone.slice(0, 64) : '' },
    apps,
  };
}

/**
 * What the top bar needs from OpenMasjidOS (`GET /api/fabric/shell`). Never throws. A version too old to have
 * it (404) means nothing; no answer keeps the last one, so one slow reply does not empty the bar.
 */
export function fetchShell(): Promise<Shell> {
  if (!fabricConfigured()) return Promise.resolve(NO_SHELL);
  if (Date.now() - shellAskedAt < SHELL_TTL_MS) return Promise.resolve(shell);
  shellAsking ??= (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(`${config.omosBaseUrl}/api/fabric/shell`, { headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret }, signal: ctrl.signal, redirect: 'error' });
      if (res.status === 404) shell = NO_SHELL;
      else if (res.ok) shell = readShell(await res.json()) ?? shell;
    } catch {
      /* offline or slow */
    } finally {
      clearTimeout(timer);
      shellAskedAt = Date.now();
      shellAsking = null;
    }
    return shell;
  })();
  return shellAsking;
}

export function _resetShellForTest(): void {
  shell = NO_SHELL;
  shellAskedAt = 0;
}

/**
 * Can OpenMasjidOS really send mail? Being connected to it says nothing: a masjid may never have set up a
 * provider, and "Email is set up" was a claim we had not checked.
 *   ready           it told us so, or it has just sent one
 *   not-configured  it told us so
 *   unknown         nobody has asked it to send yet, and this version cannot say
 */
export type MailStatus = 'ready' | 'not-configured' | 'unknown' | 'no-platform';
/** What the last real send taught us. Overrides nothing the platform says outright. */
let learned: 'ready' | 'not-configured' | null = null;
let asked: { at: number; configured: boolean | null } | null = null;
const MAIL_STATUS_TTL_MS = 60_000;

/** Ask the platform (`GET /api/fabric/email` → `{ configured }`). Older versions have no such route. */
export async function refreshMailStatus(): Promise<MailStatus> {
  if (fabricConfigured() && !(asked && Date.now() - asked.at < MAIL_STATUS_TTL_MS)) {
    let configured: boolean | null = null;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`${config.omosBaseUrl}/api/fabric/email`, { headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret }, signal: ctrl.signal, redirect: 'error' });
      const j = res.ok ? ((await res.json().catch(() => null)) as { configured?: unknown } | null) : null;
      clearTimeout(timer);
      if (typeof j?.configured === 'boolean') configured = j.configured;
    } catch {
      /* not answering is "unknown", not "no" */
    }
    asked = { at: Date.now(), configured };
  }
  return mailStatus();
}

/** The last answer. Sync, so a sender can ask without a network hop. */
export function mailStatus(): MailStatus {
  if (!fabricConfigured()) return 'no-platform';
  if (asked && asked.configured !== null) return asked.configured ? 'ready' : 'not-configured';
  return learned ?? 'unknown';
}

/** The platform says outright that it has no mail provider, so a send could only fail. */
export const mailKnownOff = (): boolean => asked?.configured === false;

export function _resetMailStatusForTest(): void {
  learned = null;
  asked = null;
}

/**
 * Send one transactional email through the masjid's OpenMasjidOS mail provider. This is the ONLY way
 * this app sends mail — it has no SMTP of its own and holds no mail credentials; the OS owns the
 * provider and the From address, so a masjid configures email once, there.
 *
 * Fail-soft and never throws — the caller treats `false` as "not sent" and degrades to a copy/print
 * link. Bodies are never logged.
 *
 * A 200 does NOT mean it sent. The platform answers `{ sent: true }` or `{ sent: false, reason }`
 * — HTTP 200 either way — because "the masjid has not configured a mail provider" is a normal
 * state, not a transport error. So we MUST read the body: trusting the status code would report a
 * suppressed invite as delivered, which is the exact silent failure this whole path exists to
 * remove. `reason` is a fixed enum from the platform (`not_configured`, `bad_recipient`, `empty`,
 * `rate_limited`, `error`) and carries no message content, so it is safe to log.
 */
export async function sendPlatformEmail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  if (!fabricConfigured()) return false;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      body: JSON.stringify({ to, subject, text, ...(html ? { html } : {}) }),
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    // 403 = we don't hold the `email` capability yet (the catalog entry predates it); 4xx/5xx = a
    // real transport failure. Both are "not sent", with no body worth trusting.
    if (!res.ok) {
      log.warn('platform email rejected', { status: res.status });
      return false;
    }
    const j = (await res.json().catch(() => null)) as { sent?: unknown; reason?: unknown } | null;
    if (j?.sent === true) {
      learned = 'ready';
      return true;
    }
    if (j?.reason === 'not_configured') learned = 'not-configured';
    log.warn('platform email not sent', { reason: typeof j?.reason === 'string' ? j.reason : 'unknown' });
    return false;
  } catch {
    return false;
  }
}

// ── WhatsApp via the platform (manifest `whatsapp: true`) ────────────────────
/**
 * WhatsApp is the OS's connection, never ours (0.50.0).
 *
 * A masjid installs OpenWA — a SELF-HOSTED, reverse-engineered WhatsApp client — from the App Store
 * and links a phone to it. Nothing goes through a third-party sending service, and nothing here holds
 * a session. This app asks the platform to send; the platform owns the socket.
 *
 * WHY THAT SEPARATION IS LOAD-BEARING AND NOT PLUMBING. WhatsApp does not permit this, and a linked
 * number can be restricted or banned — there is no way to make that risk zero. The platform runs ONE
 * paced queue shared by every installed app: randomised gaps, typing indicators, per-recipient
 * cooldowns, rolling hourly and daily caps, quiet hours. That single queue is the entire defense for
 * the masjid's number, and it only works because no app goes around it. So: no direct gateway calls
 * from here, ever, and no design that assumes a send happens now or that hundreds a day are available
 * — the caps belong to the NUMBER, and every other installed app is drawing on the same allowance.
 */
/**
 * The four words the PLATFORM answers with, plus two of our own for the ways the call itself fails.
 *
 * `not-permitted` and `unsupported` exist because collapsing them into `not-configured` was a real
 * defect, not a simplification (fixed 0.50.0-dev.6). The code did exactly that, under a comment
 * claiming both "mean the same thing to an admin standing in front of the screen" — and they do not:
 *
 *   • `not-configured` sends an admin to OpenMasjidOS → Settings → WhatsApp to set the gateway up.
 *   • `not-permitted` (403) means the gateway is fine and THIS APP is not allowed to use it —
 *     the platform checks `app.whatsapp` on the entry the masjid installed from, exactly as it does
 *     for alert ids (§9). Nothing in OpenMasjidOS → Settings will fix that.
 *
 * That third case turned out to be REAL on the first install, and it is worth recording because two of
 * the three repos involved were innocent: this app declared `whatsapp: true` correctly, OpenMasjidOS
 * gated on `app.whatsapp` correctly — and `OpenMasjidAPPS`'s catalog builder copied capabilities
 * through a hand-maintained allow-list with no `whatsapp` line, so the key never reached
 * `catalog.json` and the platform correctly refused an app that, as far as it could see, had never
 * asked. `email` surviving while `whatsapp` vanished was the entire diagnosis, and the `source` +
 * `httpStatus` fields below are what made it findable from here at all.
 *
 * Fixed at the source (catalog `364f91b`): one shared capability list the builder type-checks and
 * copies from, plus a test that holds the documented manifest template against a built entry in both
 * directions. Declaring a capability is still necessary and never sufficient — verify against the
 * BUILT entry, never against our own manifest.
 *   • `unsupported` (404/405) means the platform predates the endpoint.
 *
 * A masjid with a working, linked gateway was told their server had no WhatsApp set up, and went and
 * checked a setting that was already correct. Guessing wrong in an error message costs somebody an
 * evening; the fix is to stop guessing and say which signal actually came back.
 */
export type WhatsAppReason = 'ready' | 'not-configured' | 'not-linked' | 'unreachable' | 'not-permitted' | 'unsupported';

/** The words the platform itself may send. Anything else on the wire is not trusted as a reason. */
const PLATFORM_REASONS = ['ready', 'not-configured', 'not-linked', 'unreachable'] as const;

export interface WhatsAppStatus {
  available: boolean;
  /** Each one needs different copy from us — see whatsapp/index.ts and the settings screen. */
  reason: WhatsAppReason;
  /**
   * WHERE the reason came from, which is the diagnostic that matters when a screen and a server
   * disagree: `platform` means OpenMasjidOS said this in a 200 response, `http` means we inferred it
   * from a status code, `local` means we never got as far as asking.
   */
  source: 'platform' | 'http' | 'local';
  /** The HTTP status, when there was one. Shown to an admin verbatim — it is the difference between
   *  "your gateway is off" and "this app was refused", and no amount of prose substitutes for it. */
  httpStatus?: number;
  /**
   * Can this platform tell us what became of a message? (0.51.0, OpenMasjidOS 0.51.1+.)
   *
   * ABSENT MEANS FALSE, which is the platform's stated convention for a capability flag (the same one
   * `media` uses) and the only safe reading: an older platform says nothing here, and treating silence
   * as support would have the settings screen promise an office a delivery state that never arrives.
   */
  outcomes: boolean;
}

/** Can this masjid send WhatsApp at all? Fail-soft: anything unexpected reads as `unreachable`, which
 *  is the state that tells an admin to go and look rather than implying they never set it up. */
export async function whatsappStatus(): Promise<WhatsAppStatus> {
  if (!fabricConfigured()) return { available: false, reason: 'not-configured', source: 'local', outcomes: false };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) {
      log.warn('whatsapp status rejected', { status: res.status });
      const reason: WhatsAppReason = res.status === 403 ? 'not-permitted' : res.status === 404 || res.status === 405 ? 'unsupported' : 'unreachable';
      return { available: false, reason, source: 'http', httpStatus: res.status, outcomes: false };
    }
    const j = (await res.json().catch(() => null)) as { available?: unknown; reason?: unknown; outcomes?: unknown } | null;
    const said = typeof j?.reason === 'string' && (PLATFORM_REASONS as readonly string[]).includes(j.reason) ? (j.reason as WhatsAppReason) : null;
    // A 200 with a reason we don't recognize is the platform talking to a client that is out of date,
    // not a gateway problem — `unreachable` is the honest fallback and never claims "not set up".
    return { available: j?.available === true, reason: said ?? 'unreachable', source: 'platform', httpStatus: res.status, outcomes: j?.outcomes === true };
  } catch {
    return { available: false, reason: 'unreachable', source: 'local', outcomes: false };
  }
}

/**
 * What happened when we handed one message over. `queued` is NOT `sent` — see `sendPlatformWhatsApp`.
 *
 * `id` (0.51.0) is the platform's own message id, returned alongside the 202 from OpenMasjidOS 0.51.1
 * onward. It is the handle for `whatsappMessageStatus`, and it is the difference between a log that
 * ends at "we handed it over" and one that can say what became of it. Absent on an older platform,
 * which is why every consumer treats it as optional rather than assuming it.
 */
export type WhatsAppQueueResult =
  | { queued: true; note?: string; id?: string }
  /** `message` is the platform's own plain-language refusal, kept verbatim — see `readQueueAnswer`. */
  | { queued: false; reason: string; message?: string };

/** Where a message actually got to. `expired` is the platform dropping one it held over 24 hours. */
export type WhatsAppMessageState = 'queued' | 'sent' | 'failed' | 'expired';

/**
 * The outcome of one message, or why we could not find out.
 *
 * `unknown` is deliberately not an error state and must not be retried forever: the platform keeps
 * only the 200 most recent outcomes and scopes them to the asking app, so a 404 means "past the end
 * of that buffer, or never ours" — both of which are permanent answers to the question we asked.
 */
export type WhatsAppMessageStatus =
  | { ok: true; state: WhatsAppMessageState; reason: string | null; at: string | null }
  | { ok: false; unknown: true }
  | { ok: false; unknown: false; reason: string };

/**
 * What did the platform actually SAY? (0.51.0)
 *
 * `res.ok` was the whole test, and it turned two different answers into one. The contract is
 * `202 {"queued": true}` — so a 200, a 204, or a 202 whose body says `queued: false` all read as a
 * successful hand-over, and the queue log then said `queued` for a message the platform had not
 * taken. That is the exact shape of the fault that is impossible to diagnose from this side: our
 * records say we handed it over, and there is nothing anywhere to contradict them.
 *
 * So: an explicit `queued: false` is a FAILURE however it is dressed, and any success that is not
 * the documented 202 is queued-but-noted, with the status recorded in the log. `note` is deliberately
 * not an error — an OS that starts answering 200 must not stop this app sending — but it stops the
 * log from asserting something nobody checked.
 */
async function readQueueAnswer(res: Response): Promise<WhatsAppQueueResult> {
  if (!res.ok && res.status !== 202) {
    /**
     * KEEP THE PLATFORM'S OWN SENTENCE (0.51.0-dev.5). A 400 or 403 from OpenMasjidOS carries a
     * plain-language `error` written for a human — "That phone number needs a country code", "That is
     * the number WhatsApp is linked to", "That group has not been approved" — and every one of those
     * names something an admin can go and fix in under a minute.
     *
     * This used to reduce all of them to `http_400`, which is the difference between a settings screen
     * that says what to do and one that says a number. Recording the code and discarding the reason is
     * how a diagnosable refusal becomes indistinguishable from a lost message, and this app has just
     * spent a week on the consequences of exactly that class of mistake.
     */
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    // Bounded and stripped of control characters: it lands in a log column and then on a screen.
    const said = typeof body?.error === 'string' ? body.error.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 160) : '';
    return { queued: false, reason: `http_${res.status}`, message: said || undefined };
  }
  const body = (await res.json().catch(() => null)) as { queued?: unknown; reason?: unknown; id?: unknown } | null;
  // The platform saying so outright beats any inference from the status code.
  if (body && body.queued === false) {
    const said = typeof body.reason === 'string' ? body.reason.slice(0, 40).replace(/[^a-z0-9_-]/gi, '') : '';
    return { queued: false, reason: said ? `refused_${said}` : `refused_${res.status}` };
  }
  // 0.51.1+ returns an id alongside the 202. Bounded and character-checked before it goes anywhere
  // near a URL path — it is about to be interpolated into one (`whatsappMessageStatus`).
  const id = typeof body?.id === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(body.id) ? body.id : undefined;
  return res.status === 202 ? { queued: true, id } : { queued: true, note: `http_${res.status}`, id };
}

/**
 * What became of one message we handed over (0.51.0, needs OpenMasjidOS 0.51.1+).
 *
 * This closes the hole that made a real outage undiagnosable. A masjid turned WhatsApp on, every send
 * was accepted, and nothing arrived for more than a day — and because a 202 was the end of what this
 * app could know, our records and the office's screen both said "queued" with total confidence and no
 * way to be contradicted. (The cause was platform-side, and needed the platform's own logs to find.)
 *
 * Deliberately quiet about failure. This is a polled, best-effort enrichment of a log, not a step in
 * any flow — nothing waits on it and nothing is retried because of it, so an unreachable platform
 * simply leaves rows as they were.
 */
export async function whatsappMessageStatus(id: string): Promise<WhatsAppMessageStatus> {
  if (!fabricConfigured()) return { ok: false, unknown: false, reason: 'no_fabric' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp/status/${encodeURIComponent(id)}`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    // 404 is "no longer in the platform's 200-message buffer, or never ours" — a permanent answer, not
    // a transient one, so the caller stops asking rather than polling this id for ever.
    if (res.status === 404) return { ok: false, unknown: true };
    // A platform that has never heard of this route (older than 0.51.1) answers 404/405. The 404 above
    // catches the first, and 405 lands here as an ordinary failure, which is the right shape: nothing
    // is known and nothing is claimed.
    if (!res.ok) return { ok: false, unknown: false, reason: `http_${res.status}` };
    const j = (await res.json().catch(() => null)) as { state?: unknown; reason?: unknown; at?: unknown } | null;
    const states: WhatsAppMessageState[] = ['queued', 'sent', 'failed', 'expired'];
    if (!j || typeof j.state !== 'string' || !states.includes(j.state as WhatsAppMessageState)) {
      return { ok: false, unknown: false, reason: 'bad_shape' };
    }
    return {
      ok: true,
      state: j.state as WhatsAppMessageState,
      // Bounded and stripped: it lands in a log column and then on a screen.
      reason: typeof j.reason === 'string' && j.reason ? j.reason.slice(0, 60) : null,
      at: typeof j.at === 'string' && j.at ? j.at.slice(0, 40) : null,
    };
  } catch {
    return { ok: false, unknown: false, reason: 'unreachable' };
  }
}

/** A group the masjid's admin approved this app to post into. A label and an opaque id, nothing else —
 *  the platform never exposes the masjid's other groups, and we never learn who is in one. */
export interface WhatsAppGroup {
  id: string;
  label: string;
}

/**
 * The answer to "which groups may I post into?", with "I could not ask" kept SEPARATE from "none".
 *
 * Those two used to be the same empty array, and three things went wrong downstream, all of them the
 * kind that only shows up on a bad day:
 *
 *   • the screen hid the Groups section entirely, so a momentary platform hiccup looked exactly like
 *     an admin who had approved nothing — no error, no retry, just a feature that was there yesterday;
 *   • `groupSet` told an admin "that group isn't approved in OpenMasjidOS", sending them off to fix
 *     something that was not broken;
 *   • and nothing could ever say "you are still subscribed to a group that is no longer approved",
 *     because a withdrawn group and an unreachable platform were indistinguishable — see
 *     `trpc/whatsapp.ts` `groups`, where that distinction is what makes a stale row safe to show.
 *
 * A 429 makes this more than theoretical: the platform's Fabric limiter is per-IP across ALL of
 * `/api/fabric/*` (status, groups, send, Stripe keys, record-payment share one 120/min bucket), and it
 * answers `{ groups: [] }` with no error field at all. "Empty" is genuinely ambiguous on the wire.
 */
export type WhatsAppGroupList = { ok: true; groups: WhatsAppGroup[] } | { ok: false; reason: string };

/**
 * A stretch of time in which messages this app was told were SENT may never have been delivered
 * (platform 0.51.2). Epoch ms, and `count` is scoped to our own app id by the platform.
 */
export interface WhatsAppSuspectWindow {
  from: number;
  to: number;
  count: number;
  /**
   * WHICH of our messages, by platform id (0.51.1-dev.13). Far better than the timestamps: `from`/`to`
   * are when the PLATFORM reported them sent, while our own `created_at` is when WE handed them over, and
   * the queue sits between the two — so a time-range match was always approximate at both edges. An id
   * match is exact.
   *
   * Capped at 500 per app per window, with `truncated` saying so rather than hiding it. Empty on a
   * platform older than dev.13, which is why the timestamp path has to stay.
   */
  ids: string[];
  /** True when the id list hit the cap — fall back to the time range, which is complete by construction. */
  truncated: boolean;
  /** `session-expired | needs-relink | key-rejected | unknown`. Treat anything unrecognized as `unknown`;
   *  the platform says more may be added. */
  cause: string;
}

/**
 * Same `ok` discriminator as the group list, for the same reason and it is not a stylistic echo.
 *
 * `{ "windows": [] }` is the NORMAL answer and means "nothing to worry about". A 403, a 429 or an
 * unreachable platform would also give us an empty array if we let it — and reading that as "nothing to
 * worry about" is the exact failure this endpoint exists to fix, wearing a different hat. Reassurance we
 * did not actually receive is worse than no reassurance, so "I could not ask" stays a separate answer.
 */
export type WhatsAppSuspectList = { ok: true; windows: WhatsAppSuspectWindow[] } | { ok: false; reason: string };

/**
 * The groups an admin has approved for THIS app.
 *
 * The list is authorization, not decoration: an id we did not get from here is refused with 403, and
 * approval can be withdrawn at any moment. A confirmed-empty list means "no groups available" and the
 * feature is hidden rather than shown broken — the platform's own guidance, and the right shape for a
 * permission that is somebody else's to give.
 *
 * Still fail-soft — it never throws — but the failure is now reported rather than disguised as "none".
 */
export async function whatsappGroups(): Promise<WhatsAppGroupList> {
  if (!fabricConfigured()) return { ok: false, reason: 'no_platform' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp/groups`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) {
      // Status only — the body carries the masjid's own group nicknames (§14).
      log.warn('whatsapp groups rejected', { status: res.status });
      return { ok: false, reason: `http_${res.status}` };
    }
    const j = (await res.json().catch(() => null)) as { groups?: unknown } | null;
    // A 200 whose body is not the documented shape is a failure, not an empty list. Reading a
    // malformed answer as "no groups approved" is how a stale subscription would silently look
    // withdrawn — the one reading this code must not make.
    if (!j || !Array.isArray(j.groups)) return { ok: false, reason: 'bad_shape' };
    const groups = j.groups
      .filter((g): g is Record<string, unknown> => !!g && typeof g === 'object' && typeof (g as { id?: unknown }).id === 'string')
      .map((g) => ({ id: String(g.id), label: typeof g.label === 'string' && g.label ? g.label.slice(0, 120) : String(g.id) }));
    return { ok: true, groups };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

/**
 * WHEN WAS THE PLATFORM WRONG ABOUT "SENT"? (platform 0.51.2)
 *
 * A masjid's WhatsApp session expired the way WhatsApp Desktop signs itself out, OpenMasjidOS did not
 * notice, and for over a day every app kept getting `202 {queued}` and every message was recorded as
 * `sent` while the gateway delivered none of them. The gap is now detected in about ten minutes, but
 * there is a residual window between the link dying and the platform noticing — and the platform cannot
 * resend those, because it deletes a message's contents the moment it hands them over (deliberately: a
 * child's name and a family's fees should not sit on disk). This endpoint is how it tells us which of
 * OUR messages fall in that window, so the app that still has the source data can decide what to do.
 *
 * On the READ budget (600/min), not the send budget, so polling costs us no messages.
 *
 * Reads no body on failure and logs only the status: a window is a pair of timestamps and a count, but
 * there is no reason to put an unparsed body from any route into this app's log (§14).
 */
export async function whatsappSuspect(): Promise<WhatsAppSuspectList> {
  if (!fabricConfigured()) return { ok: false, reason: 'no_platform' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp/suspect`, {
      headers: { 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) {
      // 404/405 is simply an older platform, which is not a fault and must not read as an alarm.
      if (res.status === 404 || res.status === 405) return { ok: false, reason: 'unsupported' };
      log.warn('whatsapp suspect check rejected', { status: res.status });
      return { ok: false, reason: `http_${res.status}` };
    }
    const j = (await res.json().catch(() => null)) as { ok?: unknown; windows?: unknown } | null;
    // A 200 whose body is not the documented shape is a failure, not "no windows" — the same rule as the
    // group list, and here the wrong reading is actively reassuring.
    if (!j || !Array.isArray(j.windows)) return { ok: false, reason: 'bad_shape' };
    // `ok` arrived in platform 0.51.1-dev.13 (it was this app's request). An explicit `false` is a
    // refusal dressed as a 200 and must not read as an all-clear; ABSENT is an older platform, where the
    // 200 plus a well-formed body is all the confirmation available.
    if (j.ok === false) return { ok: false, reason: 'not_ok' };
    const windows = j.windows
      .filter((w): w is Record<string, unknown> => !!w && typeof w === 'object')
      .map((w) => ({
        from: Number(w.from),
        to: Number(w.to),
        count: Number(w.count),
        // Bounded and string-filtered: these are matched against our own stored ids, and the platform's
        // own cap is 500, so anything wildly longer is not a list we should be walking.
        ids: Array.isArray(w.ids) ? w.ids.filter((id): id is string => typeof id === 'string').slice(0, 1000) : [],
        truncated: w.truncated === true,
        cause: typeof w.cause === 'string' && w.cause ? w.cause : 'unknown',
      }))
      // A window we cannot read as a real interval is dropped rather than guessed at: a NaN bound would
      // silently select every row in the log, and this decides what an office is told about their families.
      .filter((w) => Number.isFinite(w.from) && Number.isFinite(w.to) && w.to >= w.from && Number.isFinite(w.count));
    return { ok: true, windows };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

/**
 * Post ONE announcement into ONE approved group.
 *
 * A SEPARATE FUNCTION from `sendPlatformWhatsApp`, deliberately, and this is the enforcement rather
 * than a note in a document: the platform's rule is that a group post is for genuine announcements and
 * must never carry a family's own business, because their fees are not the other 199 members'. Every
 * per-family path in this app calls `sendPlatformWhatsApp`, which has no parameter that could name a
 * group — so a receipt cannot reach a group even by mistake, and the wall is in the type system.
 *
 * The wire shape is the same endpoint with `group` in place of `to`; sending both is a 400 by design,
 * which is another reason these are two functions and not one with an optional field.
 */
export async function sendPlatformWhatsAppGroup(groupId: string, text: string): Promise<WhatsAppQueueResult> {
  if (!fabricConfigured()) return { queued: false, reason: 'no_fabric' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      body: JSON.stringify({ group: groupId, text }),
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    const answer = await readQueueAnswer(res);
    // 403 here is specifically "that group is not approved (any more)" — an authorization answer, not
    // a malformed request, and the screen should tell an admin to re-approve it rather than hunt a bug.
    if (!answer.queued) log.warn('whatsapp group post rejected', { status: res.status, reason: answer.reason });
    return answer;
  } catch {
    return { queued: false, reason: 'unreachable' };
  }
}

/**
 * Hand ONE message for ONE recipient to the platform's queue.
 *
 * `to` must already be E.164 (`+15550101234`) — whatsapp/numbers.ts is the one place that gets a
 * stored number into that shape. One recipient per call is the API's design, not a limitation to work
 * around: the queue paces a loop correctly, and "one parent at a time" is the shape this whole feature
 * is supposed to have.
 *
 * A 202 means QUEUED, and the gap between that and delivery is larger than it sounds. The platform
 * serializes every sender behind one queue with a randomised 6–20s gap, a 60s per-recipient cooldown,
 * caps of 12/hour and 60/day (4/hour and 10/day for groups), a seven-day warm-up ramp on a freshly
 * linked number — and **quiet hours, 21:00–07:00 by default, checked FIRST**. A receipt queued at
 * 03:00 is held until 07:00. It is never dropped, but nothing may block on this, and no screen may
 * ever say "sent" on the strength of a 202 (see the settings copy, which says so in plain words).
 *
 * The BODY IS NEVER LOGGED, on any path including the failures — it routinely carries a child's name
 * and a family's fees (§14). Status codes and counts only.
 */
export async function sendPlatformWhatsApp(to: string, text: string): Promise<WhatsAppQueueResult> {
  if (!fabricConfigured()) return { queued: false, reason: 'no_fabric' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/whatsapp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      body: JSON.stringify({ to, text }),
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    const answer = await readQueueAnswer(res);
    // 400 bad number / empty text / no gateway / queue full · 403 we didn't declare `whatsapp: true`
    // · 429 slow down. All four are the platform protecting the masjid's number; none is retried here.
    if (!answer.queued) log.warn('whatsapp queue rejected', { status: res.status, reason: answer.reason });
    return answer;
  } catch {
    return { queued: false, reason: 'unreachable' };
  }
}

// ── Admin alerts (manifest `alerts:`) ────────────────────────────────────────
/** The alert ids we declare in manifest.yaml. Declaring one IS the authorization — the platform
 *  refuses any id an app didn't declare — and the admin picks email/webhook/off per alert. */
export type AlertId =
  | 'autopay-disabled'
  | 'lookup-lockout'
  | 'reconcile-recovered'
  | 'payment-short'
  | 'past-due'
  | 'payment-refunded'
  | 'admissions-inquiry'
  | 'test';

/** The platform's alert severities. Note these are NOT `notifyPlatform`'s levels — that endpoint
 *  takes `warn`, this one takes `warning`, and sending the wrong word silently downgrades to the
 *  platform's default. */
export type AlertLevel = 'info' | 'success' | 'warning' | 'error';

/**
 * Raise an admin alert. Unlike `notifyPlatform` (webhook only, and silently dead until an admin
 * configures one), an alert can reach the admin's EMAIL as well, which is why the security-relevant
 * events use this. Fail-soft; a muted alert is normal, not an error.
 *
 * The id field on the wire is `alert`, NOT `id` — the platform reads `body.alert` and 400s when it
 * is missing, so getting this wrong makes every alert vanish (fail-soft hides it completely).
 * The id must also be declared in our manifest `alerts:` list AND present in the CATALOG entry the
 * platform installed us from: declaring a new id here does nothing until the release + registry
 * bump lands, and until then the platform answers 400 "Unknown alert".
 */
export async function raiseAlert(id: AlertId, text: string, opts: { title?: string; level?: AlertLevel } = {}): Promise<boolean> {
  if (!fabricConfigured()) return false;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/alert`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      body: JSON.stringify({ alert: id, text, title: opts.title, level: opts.level ?? 'warning' }),
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    if (!res.ok) {
      // 400 = an id the installed catalog entry doesn't declare; 403 = no secret match.
      log.warn('platform alert rejected', { alert: id, status: res.status });
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Fire a notification to the masjid webhook via the OS core (CLAUDE.md §4 — payments, autopay
 * failures, Student-ID lookup lockouts). The OS `/api/fabric/notify` contract is
 * `{ title?, text (required), level? }` (verified against the platform code). Best-effort: no-op when
 * the platform isn't wired in, never throws.
 *
 * WHAT `text` MAY CARRY IS THE CALLER'S DECISION, AND THERE IS EXACTLY ONE CALLER: `alertStaff` in
 * alerts/index.ts. It sends the de-identified `publicText` by default, because this app cannot see
 * where the webhook ends up — the platform forwards it to whatever URL the masjid configured, usually
 * a chat channel with a membership we know nothing about. Since 0.51.0-dev.17 an office may switch the
 * eligible events over to the naming text deliberately. Do not add a second caller: it would bypass
 * that switch, and the choice belongs in the one place that decides who hears about an event (§16).
 *
 * Prefer `raiseAlert` for anything security-relevant: this endpoint is webhook-only and silently dead
 * until an admin configures one, whereas an alert can reach their email.
 */
export async function notifyPlatform(text: string, opts: { title?: string; level?: 'info' | 'warn' | 'error' } = {}): Promise<void> {
  if (!fabricConfigured()) return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${config.omosBaseUrl}/api/fabric/notify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-OpenMasjid-App-Secret': config.omosAppSecret },
      body: JSON.stringify({ text, title: opts.title, level: opts.level }),
      signal: ctrl.signal,
      redirect: 'error',
    });
    clearTimeout(timer);
    /**
     * SAY SO WHEN IT DID NOT LAND (0.51.0-dev.17). This function used to ignore the response entirely:
     * no status check, no log line, nothing. So a masjid with a misconfigured or removed webhook got
     * silence in the one place that could have told them, which is the same invisible-failure shape
     * `raiseAlert` above already avoids and that the WhatsApp `blockers` list was invented to kill
     * (§9). It matters more now that an office can deliberately route naming text here and will
     * reasonably expect to see it arrive.
     *
     * A 200 DOES NOT MEAN IT WAS DELIVERED, and checking only the status is the trap this landed in
     * first. The platform's `/api/fabric/notify` handler ends `return reply.send(result)` — an
     * unconditional 200 — where `result` is `{ delivered: true }` or `{ delivered: false, reason }`,
     * because `sendNotification` fails soft: a webhook that is disabled, has a bad URL, is rate
     * limited, or answered 404 all come back 200. So a status-only check fires for none of the cases
     * this is actually about, and DOES fire on a 403 (we lack the `notifications` capability), where
     * "the masjid's webhook rejected it" would blame a webhook that was never contacted.
     *
     * Which is exactly the shape `sendPlatformEmail` above documents at length, on the same endpoint
     * family — so this reads the body the same way. `reason` is a fixed enum from the platform
     * (`disabled`, `bad_url`, `empty`, `rate_limited`, `http_<status>`, `error`) and carries no message
     * content, so logging it clears §14; the text we sent is never echoed back and is never logged.
     */
    if (!res.ok) {
      log.warn('platform refused the notification', { status: res.status });
      return;
    }
    const j = (await res.json().catch(() => null)) as { delivered?: unknown; reason?: unknown } | null;
    if (j?.delivered === true) return;
    log.warn('masjid webhook did not receive the notification', { reason: typeof j?.reason === 'string' ? j.reason : 'unknown' });
  } catch {
    /* best-effort — a missed notification is never a failure of the operation that triggered it */
  }
}
