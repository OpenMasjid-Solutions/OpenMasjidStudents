// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The finance app, in the same shell as the admin one (§15) with its own three pages and no other apps.
 *  Finance works on the LAN and over the Cloudflare tunnel (§5); every read/write is
 *  admin+finance-scoped server-side.
 *
 *  Finance gets the year view read-only — it can read the grid and print it, but changing which
 *  optional columns show (guardian contact details among them) is admin-only, so `canConfigure` is
 *  false. */
import { Fragment } from 'react';
import { WindowsProvider } from '../../components/Windows';
import { SchoolProvider } from '../../components/SchoolTabs';
import { AppShell } from '../../components/AppShell';
import { FINANCE_ITEMS, type FinanceSection } from '../../components/Rail';
import { trpc } from '../../lib/trpc';
import { OpenRecord, useArrival } from '../../components/Jump';
import { Billing } from '../admin/Billing';
import { YearView } from '../admin/YearView';
import { Students } from '../admin/Students';

export function FinanceApp({ lan }: { lan: boolean }) {
  const utils = trpc.useUtils();
  const { place, setPlace, find, visit } = useArrival('finance', lan);
  const section: FinanceSection = place.section === 'classes' ? 'year' : place.section === 'students' ? 'students' : 'billing';
  const setSection = (s: FinanceSection) => setPlace({ section: s === 'year' ? 'classes' : s });
  const onSignedOut = () => void utils.auth.session.invalidate();
  return (
    <WindowsProvider>
      {/* Finance shares the Students and Year screens with admin, so it needs the same school
          switcher — and a finance account limited to one school (Settings → Team & access) sees only that
          one's tab. Without the provider those screens would render with no switcher at all. */}
      <SchoolProvider>
        <AppShell role="finance" items={FINANCE_ITEMS} active={section} onNavigate={(s) => setSection(s as FinanceSection)} onFind={find} onSignedOut={onSignedOut}>
          <OpenRecord place={place} readOnly />
          <Fragment key={visit}>{section === 'year' ? <YearView canConfigure={false} /> : section === 'students' ? <Students readOnly place={place} /> : <Billing canManagePlans={false} place={place} />}</Fragment>
        </AppShell>
      </SchoolProvider>
    </WindowsProvider>
  );
}
