// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** What the bar offers with OpenMasjidOS around it and without: the OpenMasjidOS links must open in this tab. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import '../lib/i18n';
import { BarStart, PhoneApps } from './TopBar';

const HOME = 'https://os.local/';
const apps = [
  { id: 'display', name: 'Display', running: true, self: false },
  { id: 'students', name: 'Students', running: true, self: true },
  { id: 'my app/x', name: 'Mine', running: false, self: false },
];

describe('the top bar', () => {
  it('has this app’s name and no links when there is no OpenMasjidOS, or for finance', () => {
    const html = renderToStaticMarkup(<BarStart home={null} apps={apps} />);
    expect(html).toContain('Students');
    expect(html).not.toContain('<a ');
  });

  it('links home and to each app in this tab, and marks this one as the open page', () => {
    const html = renderToStaticMarkup(<BarStart home={HOME} apps={apps} />);
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([HOME, HOME, `${HOME}open/display`, `${HOME}open/my%20app%2Fx`]);
    expect(html).not.toContain('target=');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Display"');
    expect(html).not.toContain('aria-label="Mine"'); // it says that it is off
    expect(html.match(/c-dot--off/g)).toHaveLength(1);
  });

  it('still has a tab for this app when OpenMasjidOS sends no list', () => {
    expect(renderToStaticMarkup(<BarStart home={HOME} apps={[]} />).match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('on a phone names this app, and has Home and every app in the row under the bar', () => {
    for (const home of [null, HOME]) expect(renderToStaticMarkup(<BarStart home={home} apps={apps} />)).toMatch(/c-phone-only">.*?<b>Students<\/b>/);
    const html = renderToStaticMarkup(<PhoneApps home={HOME} apps={apps} />);
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([HOME, `${HOME}open/display`, `${HOME}open/my%20app%2Fx`]);
    expect(html).not.toContain('target=');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('no other link to OpenMasjidOS opens a new tab', () => {
    for (const f of ['OsLink.tsx', 'FromMasjid.tsx', 'TopBar.tsx', 'Search.tsx']) expect(readFileSync(new URL(f, import.meta.url), 'utf8'), f).not.toContain('_blank');
  });
});
