// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * WHO IS TALKING TO US (0.54.0): when Donations and Kiosk last called over the Fabric, and what they said
 * their tuition campaign is doing (§11.2 `info.campaign`). It answers "is the kiosk connected?" and lets a
 * parent be sent to the page where tuition is really paid, with nobody typing an address.
 *
 * It knows only what a consumer told it. An app that never calls is "not seen", never "not installed".
 */
import { getSetting, setSetting, SETTING_KEYS } from './index';

export const CONSUMER_APPS = ['donations', 'kiosk'] as const;
export type ConsumerApp = (typeof CONSUMER_APPS)[number];
export const CAMPAIGN_STATES = ['live', 'hidden', 'none'] as const;
export type CampaignState = (typeof CAMPAIGN_STATES)[number];

export interface ConsumerStatus {
  /** Unix ms. */
  lastSeenAt: number;
  /** null when the app has never said, which is what a version before this contract does. */
  state: CampaignState | null;
  payUrl: string | null;
}

/** Written at most this often when nothing but the time has changed: a kiosk may call every few seconds. */
const WRITE_EVERY_MS = 60_000;
/** A pay page nobody has confirmed for this long is not printed on a parent's bill. */
const PAY_URL_FRESH_MS = 7 * 24 * 60 * 60 * 1000;

let cache: Partial<Record<ConsumerApp, ConsumerStatus>> | null = null;
let writtenAt = 0;

const isConsumer = (v: unknown): v is ConsumerApp => (CONSUMER_APPS as readonly unknown[]).includes(v);

/**
 * The address, only if a parent could open it from home. It ends up on printed bills, so it is held to what
 * belongs there: https, a public host name, and no login or token inside it.
 */
export function publicPayUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 300) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname;
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
  if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[') || /\.(local|lan|home|internal|localhost)$/.test(host)) return null;
  return u.href.replace(/\/$/, '');
}

function load(): Partial<Record<ConsumerApp, ConsumerStatus>> {
  if (cache) return cache;
  const out: Partial<Record<ConsumerApp, ConsumerStatus>> = {};
  try {
    const raw = JSON.parse(getSetting(SETTING_KEYS.connectedApps) ?? '{}') as Record<string, Partial<ConsumerStatus> | null>;
    for (const app of CONSUMER_APPS) {
      const v = raw[app];
      if (!v || typeof v.lastSeenAt !== 'number') continue;
      out[app] = { lastSeenAt: v.lastSeenAt, state: CAMPAIGN_STATES.includes(v.state as CampaignState) ? (v.state as CampaignState) : null, payUrl: publicPayUrl(v.payUrl) };
    }
  } catch {
    /* unreadable row — start again; the next call puts it right */
  }
  return (cache = out);
}

/** An app called us. `campaign` comes with `info` only, so any other call keeps what was last said. */
export function noteConsumer(app: unknown, campaign?: { state: CampaignState; payUrl?: string }, now = Date.now()): void {
  if (!isConsumer(app)) return;
  const all = load();
  const was = all[app];
  const next: ConsumerStatus = {
    lastSeenAt: now,
    state: campaign ? campaign.state : (was?.state ?? null),
    payUrl: campaign ? publicPayUrl(campaign.payUrl) : (was?.payUrl ?? null),
  };
  all[app] = next;
  if (was && was.state === next.state && was.payUrl === next.payUrl && now - writtenAt < WRITE_EVERY_MS) return;
  writtenAt = now;
  setSetting(SETTING_KEYS.connectedApps, JSON.stringify(all));
}

export function connectedApps(): { app: ConsumerApp; status: ConsumerStatus | null }[] {
  const all = load();
  return CONSUMER_APPS.map((app) => ({ app, status: all[app] ?? null }));
}

/** The donation site's own tuition page, while its campaign is showing. */
export function reportedPayUrl(now = Date.now()): string | null {
  const d = load().donations;
  return d && d.state === 'live' && now - d.lastSeenAt < PAY_URL_FRESH_MS ? d.payUrl : null;
}

/** For tests, which clear the settings table underneath the cache. */
export function _resetConnectedAppsForTest(): void {
  cache = null;
  writtenAt = 0;
}
