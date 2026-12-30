// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The staff search: every page it lists must open, and finance must not be shown one it cannot have. */
import { describe, it, expect } from 'vitest';
import i18n from './i18n';
import { arrivalFor } from './adminPath';
import { matching, opensSearch, osPages, osSearchUrl, pagesFor } from './search';

const t = i18n.t.bind(i18n) as typeof i18n.t;

describe('the pages it lists', () => {
  it('all exist, and all have a name', () => {
    for (const role of ['admin', 'finance'] as const)
      for (const p of pagesFor(role, t)) {
        expect(arrivalFor('admin', '', `?go=${p.go}`).gone, p.go).toBeUndefined();
        expect(`${p.name} ${p.under}`, p.go).not.toMatch(/\w\.\w/); // an i18n key nobody wrote
      }
    expect(osPages('https://os.local/', t).map((p) => p.name).filter((n) => n.includes('.'))).toEqual([]);
  });

  it('are only finance’s own for finance', () => {
    expect(pagesFor('finance', t).map((p) => p.go).filter((go) => !/^(students|classes\/year|billing(\/.+)?)$/.test(go))).toEqual([]);
    expect(pagesFor('finance', t).length).toBeGreaterThan(3);
  });
});

describe('looking', () => {
  const names = (q: string) => matching(q, pagesFor('admin', t)).map((p) => p.go);
  it('puts the name first, then the place it is in, and finds nothing for nothing', () => {
    expect(names('pay')[0]).toBe('settings/payments');
    expect(names('settings wording')).toEqual(['settings/school/wording']);
    expect(names('  ')).toEqual([]);
    expect(names('zzz')).toEqual([]);
  });

  it('hands the words to OpenMasjidOS whole', () => {
    expect(osSearchUrl('https://os.local/', 'hall & lobby')).toBe('https://os.local/?search=1&q=hall%20%26%20lobby');
  });

  it('opens on / and Ctrl+K, but / is a letter while typing', () => {
    const key = (k: object) => ({ key: '', code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...k });
    expect([opensSearch(key({ key: '/' }), false), opensSearch(key({ key: 'k', ctrlKey: true }), true), opensSearch(key({ key: 'k', metaKey: true }), false)]).toEqual([true, true, true]);
    expect([opensSearch(key({ key: '/' }), true), opensSearch(key({ key: 'k' }), false)]).toEqual([false, false]);
  });
});
