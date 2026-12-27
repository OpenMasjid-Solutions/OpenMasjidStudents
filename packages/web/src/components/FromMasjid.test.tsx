// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import '../lib/i18n';
import { MasjidChoice } from './FromMasjid';
import { openAppUrl } from './OsLink';

const html = (choice: { follows: boolean; masjid: string; own: string } | undefined, onFollow = vi.fn()) => {
  const out = renderToStaticMarkup(<MasjidChoice field="phone" choice={choice} dashboard="http://192.168.1.5/" onFollow={onFollow} />);
  expect(onFollow).not.toHaveBeenCalled(); // drawing it never chooses
  return out;
};

describe('yours, or the masjid’s', () => {
  it('says where a followed value comes from, and offers the old one back only if there is one', () => {
    const out = html({ follows: true, masjid: '555-0100', own: '' });
    expect(out).toContain('From your masjid profile');
    expect(out).toContain('href="http://192.168.1.5/settings/profile"');
    expect(out).not.toContain('<button');
    expect(html({ follows: true, masjid: '555-0100', own: '555-0199' })).toContain('Use yours again');
  });
  it('shows both and lets the office choose when they differ, a blank included', () => {
    for (const own of ['555-0199', '']) {
      const out = html({ follows: false, masjid: '555-0100', own });
      expect(out).toContain('Yours');
      expect(out).toContain('555-0100');
      expect(out).toContain('Use the masjid’s');
    }
  });
  it('shows nothing when there is nothing to choose', () => {
    for (const c of [undefined, { follows: true, masjid: '', own: 'x' }, { follows: false, masjid: 'x', own: 'x' }]) expect(html(c)).toBe('');
  });
});

describe('a link to another app', () => {
  it('goes through OpenMasjidOS, on the masjid network and online', () => {
    const to = '?to=%2Fadmin%3Fgo%3Dappeals';
    expect(openAppUrl('http://192.168.1.5:8080/', 'donations', '/admin?go=appeals')).toBe(`http://192.168.1.5:8080/open/donations${to}`);
    expect(openAppUrl('https://masjid.test/', 'donations', '/admin?go=appeals')).toBe(`https://masjid.test/open/donations${to}`);
  });
});
