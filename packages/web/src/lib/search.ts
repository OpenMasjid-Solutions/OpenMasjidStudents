// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** What the search in the staff top bar can find, and in which order. */
import type { TFunction } from 'i18next';
import { arrivalFor } from './adminPath';

export interface Findable {
  name: string;
  /** Where it is: the small line under its name. */
  under?: string;
}

const fold = (s: string) => s.normalize('NFKD').replace(/[\p{M}'’]/gu, '').toLowerCase();

/** Every typed word has to be there. A name that starts with them comes first, then a name that has them. */
export function matching<T extends Findable>(query: string, items: T[]): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rank = ({ name, under = '' }: T) => {
    const called = fold(name);
    if (called.startsWith(words.join(' '))) return 0;
    if (words.every((w) => called.includes(w))) return 1;
    return words.every((w) => `${called} ${fold(under)}`.includes(w)) ? 2 : 3;
  };
  return items
    .map((item) => ({ item, at: rank(item) }))
    .filter((m) => m.at < 3)
    .sort((a, b) => a.at - b.at)
    .map((m) => m.item);
}

/** Would a key pressed here be typed into something? */
export const typingIn = (at: EventTarget | null): boolean =>
  at instanceof Element && !!at.closest('input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]');

/** Does this key open the search? "/" is only a letter while somebody is typing. */
export function opensSearch(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>, typing: boolean): boolean {
  if (e.altKey) return false;
  if (!e.ctrlKey && !e.metaKey) return e.key === '/' && !typing;
  // With an Arabic or Urdu keyboard on, the K key says another letter.
  return !e.shiftKey && (e.key.toLowerCase() === 'k' || (e.code === 'KeyK' && !/^[a-z]$/i.test(e.key)));
}

/** This app's own pages: the `?go=` name of each (lib/adminPath.ts), its label, and what it is part of. */
const PAGES: [go: string, label: string, ...under: string[]][] = [
  ['dashboard', 'nav.dashboard'],
  ['students', 'nav.students'],
  ['admissions', 'nav.admissions'],
  ['admissions/readmission', 'admissions.viewReadmission', 'nav.admissions'],
  ['classes/year', 'nav.year', 'nav.classes'],
  ['classes/structure', 'nav.structure', 'nav.classes'],
  ['billing', 'nav.billing'],
  ['billing/record-payment', 'billing.recordPayment', 'nav.billing'],
  ['billing/plans', 'billing.feePlans', 'nav.billing'],
  ['billing/items', 'billing.items', 'nav.billing'],
  ['billing/charges', 'billing.charges', 'nav.billing'],
  ['billing/invoices', 'billing.generateInvoices', 'nav.billing'],
  ['billing/sync', 'billing.paymentsSync', 'nav.billing'],
  ['settings', 'nav.settings'],
  ['settings/school', 'settings.tab.details', 'nav.settings', 'settings.section.school'],
  ['settings/school/wording', 'settings.tab.wording', 'nav.settings', 'settings.section.school'],
  ['settings/students/fields', 'settings.tab.fields', 'nav.settings', 'settings.section.students'],
  ['settings/students/admissions', 'settings.tab.admissions', 'nav.settings', 'settings.section.students'],
  ['settings/messages/emails', 'settings.tab.emails', 'nav.settings', 'settings.section.messages'],
  ['settings/messages/whatsapp', 'settings.tab.whatsapp', 'nav.settings', 'settings.section.messages'],
  ['settings/messages/alerts', 'settings.tab.alerts', 'nav.settings', 'settings.section.messages'],
  ['settings/payments', 'settings.section.payments', 'nav.settings'],
  ['settings/team', 'settings.section.team', 'nav.settings'],
  ['settings/advanced', 'settings.section.advanced', 'nav.settings'],
];

/** The pages this person may open. The rule is the links' own (`arrivalFor`): what it turns away is not listed. */
export function pagesFor(role: 'admin' | 'finance', t: TFunction): (Findable & { go: string })[] {
  const own = (go: string) => role === 'admin' || go === 'billing' || JSON.stringify(arrivalFor(role, '', `?go=${go}`)) !== JSON.stringify(arrivalFor(role, '', '?go=billing'));
  return PAGES.filter(([go]) => own(go)).map(([go, label, ...under]) => ({ go, name: t(label), under: under.map((u) => t(u)).join(' · ') }));
}

/** OpenMasjidOS's own pages: the path, its label, and whether it is part of its Settings. */
const OS_PAGES: [path: string, label: string, setting?: true][] = [
  ['/', 'home'],
  ['/topology', 'topology'],
  ['/devices', 'devices'],
  ['/apps', 'apps'],
  ['/store', 'store'],
  ['/alerts', 'alerts'],
  ['/files', 'files'],
  ['/settings', 'settings'],
  ['/settings/profile', 'profile', true],
  ['/settings/appearance', 'appearance', true],
  ['/settings/payments', 'payments', true],
  ['/settings/messaging', 'messaging', true],
  ['/settings/remote', 'remote', true],
];
export const osPages = (home: string, t: TFunction): (Findable & { href: string })[] =>
  OS_PAGES.map(([path, label, setting]) => ({ href: new URL(path, home).href, name: t(`find.os.${label}`), under: setting && t('find.os.settings') }));

/** The same search, in OpenMasjidOS, where the devices are. */
export const osSearchUrl = (home: string, query: string) => new URL(`/?search=1&q=${encodeURIComponent(query)}`, home).href;
