// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * THE MASJID'S OWN PROFILE, kept once in OpenMasjidOS, and which of our settings follow it (0.54.0).
 *
 * Two rows: the last good copy of what the platform said, and the list of fields that FOLLOW it. A followed
 * field is read through at the moment it is needed (`getSchoolName` and friends in ./index), so nothing is
 * ever copied over what an office typed, and their own value is still there if they switch back.
 *
 * No list means a new install, where every field follows. An install that was already in use got an empty list
 * from migration 0047, so an update changes nothing it had saved, including a box it had left blank on purpose.
 *
 * CURRENCY AND TIME ZONE ARE NOT ON THE LIST AND MUST NOT BE. One relabels every past bill, the other moves the
 * day a card is charged. The screen may suggest them; a person confirms.
 */
import { deleteSetting, getSetting, parseLogoDataUri, setSetting, SETTING_KEYS } from './index';
import { isTimeZone } from './dates';

export const MASJID_FIELDS = ['name', 'logo', 'address', 'phone', 'email', 'website'] as const;
export type MasjidField = (typeof MASJID_FIELDS)[number];
/** The four a tuition bill can be written in. Any other currency is not suggested. */
export const CURRENCIES = ['usd', 'cad', 'gbp', 'eur'] as const;

/** The same limits Settings puts on the same boxes: these are printed in the same places. */
const LIMITS = { name: 160, address: 240, phone: 60, email: 200, website: 200 } as const;

export interface MasjidProfile extends Record<keyof typeof LIMITS, string> {
  currency: (typeof CURRENCIES)[number] | null;
  timeZone: string | null;
  hasLogo: boolean;
}

/** Only what we use, each part checked. null when it is not a profile at all. Read back through here too. */
export function readProfile(raw: unknown): MasjidProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const text = (k: keyof typeof LIMITS) => (typeof r[k] === 'string' ? r[k].trim().slice(0, LIMITS[k]).trim() : '');
  const currency = String(r.currency ?? '').toLowerCase();
  const zone = r.timezone ?? r.timeZone; // the platform's spelling, then ours
  return {
    name: text('name'),
    address: text('address'),
    phone: text('phone'),
    email: text('email'),
    website: text('website'),
    currency: (CURRENCIES as readonly string[]).includes(currency) ? (currency as MasjidProfile['currency']) : null,
    timeZone: isTimeZone(zone) ? zone : null,
    hasLogo: r.hasLogo === true,
  };
}

export function getMasjidProfile(): MasjidProfile | null {
  try {
    return readProfile(JSON.parse(getSetting(SETTING_KEYS.masjidProfile) ?? 'null'));
  } catch {
    return null;
  }
}

/** Keep the platform's answer. `logo` undefined means the picture could not be fetched, so the old one stays. */
export function saveMasjidProfile(profile: MasjidProfile, logo: string | null | undefined): void {
  const next = JSON.stringify(profile);
  if (next !== getSetting(SETTING_KEYS.masjidProfile)) setSetting(SETTING_KEYS.masjidProfile, next);
  if (logo === undefined || logo === getSetting(SETTING_KEYS.masjidLogo)) return;
  if (logo) setSetting(SETTING_KEYS.masjidLogo, logo);
  else deleteSetting(SETTING_KEYS.masjidLogo);
}

export function followedFields(): MasjidField[] {
  const raw = getSetting(SETTING_KEYS.masjidFollow);
  if (raw === null) return [...MASJID_FIELDS];
  try {
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) ? MASJID_FIELDS.filter((f) => list.includes(f)) : [];
  } catch {
    return []; // unreadable: showing what the office typed is the safe side
  }
}

export function setFollows(field: MasjidField, on: boolean): void {
  const rest = followedFields().filter((f) => f !== field);
  setSetting(SETTING_KEYS.masjidFollow, JSON.stringify(on ? [...rest, field] : rest));
}

/** The masjid's value for this field, whether or not we follow it. '' when the profile does not have one. */
export function masjidValue(field: MasjidField): string {
  if (field !== 'logo') return getMasjidProfile()?.[field] ?? '';
  const logo = getMasjidProfile()?.hasLogo ? getSetting(SETTING_KEYS.masjidLogo) : null;
  return logo && parseLogoDataUri(logo) ? logo : '';
}

/** What to use in place of the office's own value, or '' to use theirs. */
export const followed = (field: MasjidField): string => (followedFields().includes(field) ? masjidValue(field) : '');
