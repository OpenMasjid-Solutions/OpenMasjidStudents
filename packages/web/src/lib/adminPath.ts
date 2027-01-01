// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Which screen an address opens. The app has no router: the address is read once, when somebody arrives.
 *
 * `/?go=<page>[/<section>][&open=<item>[:<id>]]` is the link OpenMasjidOS and the other apps use (docs/JUMP_LINKS.md).
 * A LINK ONLY EVER SHOWS SOMETHING. Nothing here may save, send, charge or fill in a form: anybody can write
 * an address, so every name is on a list below and an id is only something to look up.
 */
import type { Section } from '../components/Rail';

export type ClassesView = 'year' | 'structure';
/** Only our own record ids travel in a link. Never a Student ID, a name or an amount. */
export type RecordKind = 'family' | 'student' | 'inquiry';
export type FormKind = 'add' | 'import' | 'siblings' | 'welcome-message' | 'bill-many' | 'mid-year' | 'new-year' | 'setup';
export type Opening = { kind: RecordKind; id: string } | { kind: FormKind };
export interface Place {
  section: Section;
  /** The part of the page: a half of Classes or Admissions, a Settings tab, or a Billing panel. */
  view?: string;
  open?: Opening;
  /** The link named something that does not exist (any more), so say so on the nearest page that does. */
  gone?: true;
}

const DASHBOARD: Place = { section: 'dashboard' };
export const BILLING_PANELS = ['record-payment', 'plans', 'items', 'charges', 'invoices', 'sync'] as const;
export type BillingPanel = (typeof BILLING_PANELS)[number];

const GO: Record<string, Place> = {
  dashboard: DASHBOARD,
  attendance: DASHBOARD, // reserved for the register (CLAUDE.md §4a Phase 3)
  students: { section: 'students' },
  admissions: { section: 'admissions' },
  'admissions/readmission': { section: 'admissions', view: 'readmission' },
  classes: { section: 'classes' },
  'classes/year': { section: 'classes', view: 'year' },
  'classes/structure': { section: 'classes', view: 'structure' },
  billing: { section: 'billing' },
  ...Object.fromEntries(BILLING_PANELS.map((p) => [`billing/${p}`, { section: 'billing', view: p } as Place])),
  settings: { section: 'settings' },
  'settings/school': { section: 'settings', view: 'details' },
  'settings/school/wording': { section: 'settings', view: 'wording' },
  'settings/students': { section: 'settings', view: 'fields' },
  'settings/students/fields': { section: 'settings', view: 'fields' },
  'settings/students/admissions': { section: 'settings', view: 'admissions' },
  'settings/messages': { section: 'settings', view: 'emails' },
  'settings/messages/emails': { section: 'settings', view: 'emails' },
  'settings/messages/whatsapp': { section: 'settings', view: 'whatsapp' },
  'settings/messages/alerts': { section: 'settings', view: 'alerts' },
  'settings/payments': { section: 'settings', view: 'payments' },
  'settings/team': { section: 'settings', view: 'team' },
  'settings/advanced': { section: 'settings', view: 'advanced' },
};

/** Where each item opens, first choice first, and whether finance may have it (§5). */
const OPEN: Record<Opening['kind'], { on: Place[]; record?: true; finance?: true }> = {
  family: { on: [GO.students!], record: true, finance: true },
  student: { on: [GO.students!], record: true, finance: true },
  inquiry: { on: [GO.admissions!], record: true },
  add: { on: [GO.students!, GO.admissions!] },
  import: { on: [GO.students!] },
  siblings: { on: [GO.students!] },
  'welcome-message': { on: [GO.students!] },
  'bill-many': { on: [GO.billing!], finance: true },
  'mid-year': { on: [GO.billing!] },
  'new-year': { on: [GO['classes/structure']!] },
  setup: { on: [DASHBOARD] },
};

/** `year`, `structure` and `staff` were tabs of their own until 0.54.0, so their names still work as a path. */
const OLD_PATHS: Record<string, Place> = { year: GO['classes/year']!, structure: GO['classes/structure']!, staff: GO['settings/team']! };

const tidy = (v: string) => v.replace(/^\/+|\/+$/g, '').toLowerCase();
const look = <T,>(map: Record<string, T>, name: string): T | undefined => (Object.hasOwn(map, name) ? map[name] : undefined);

/** `path` is the address without the mount prefix (`entryPath`). Anything unknown is the Dashboard. */
export function placeFor(path: string): Place {
  const name = tidy(path);
  return look(OLD_PATHS, name) ?? look(GO, name) ?? DASHBOARD;
}

/** The address of a page, for the dashboard we are framed in. `placeFor` reads it back. */
export function pathOf({ section, view }: Pick<Place, 'section' | 'view'>): string {
  const name = Object.keys(GO).find((k) => GO[k]!.section === section && (GO[k]!.view ?? '') === (view ?? ''));
  return !name || name === 'dashboard' ? '/' : `/${name}`;
}

function goTo(name: string): Place {
  const known = look(GO, tidy(name));
  if (known) return known;
  const parent = tidy(name).split('/').slice(0, -1).join('/');
  return { ...(parent ? goTo(parent) : DASHBOARD), gone: true };
}

function parse(path: string, search: string): Place {
  const q = new URLSearchParams(search);
  const go = q.get('go');
  const open = q.get('open');
  const place = go !== null ? goTo(go) : placeFor(path);
  if (open === null) return place;
  const [, name = '', id] = /^([a-z-]+)(?::([A-Za-z0-9_-]{1,64}))?$/.exec(open) ?? [];
  const spec = look(OPEN, name as Opening['kind']);
  if (!spec || !!spec.record !== !!id) return { ...place, gone: true };
  const home = spec.on.find((p) => p.section === place.section) ?? spec.on[0]!;
  return { ...home, open: { kind: name, id } as Opening };
}

/** What this person's link opens. Somebody without access to it gets the page they normally start on. */
export function arrivalFor(role: 'admin' | 'finance', path: string, search: string): Place {
  const place = parse(path, search);
  if (role === 'admin') return place;
  const allowed = place.section === 'students' || place.section === 'billing' || (place.section === 'classes' && place.view !== 'structure');
  return allowed && (!place.open || OPEN[place.open.kind].finance) ? place : { section: 'billing' };
}
