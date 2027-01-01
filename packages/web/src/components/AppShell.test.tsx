// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Inside the dashboard's page there is one top bar, and it is the dashboard's. */
import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import '../lib/i18n';
import { AppShell } from './AppShell';
import { ADMIN_ITEMS } from './Rail';

it('framed: the rail and the page, with no top bar', () => {
  const html = renderToStaticMarkup(
    <AppShell framed role="admin" items={ADMIN_ITEMS} active="settings" onNavigate={() => {}} onFind={() => {}} onSignedOut={() => {}}>
      <p>page</p>
    </AppShell>,
  );
  expect(html).toContain('c-shell--framed');
  expect(html).not.toContain('c-topbar');
  expect(html.match(/c-rail__item/g)!.length).toBeGreaterThanOrEqual(ADMIN_ITEMS.length);
  expect(html).toContain('<p>page</p>');
});
