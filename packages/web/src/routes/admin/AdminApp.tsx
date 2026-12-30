// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The admin app in the OpenMasjidOS shell (§15): top bar, rail, and windows for records.
 *  Admin-only (§12.4). */
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WindowsProvider } from '../../components/Windows';
import { SchoolProvider } from '../../components/SchoolTabs';
import { AppShell } from '../../components/AppShell';
import { ADMIN_ITEMS, type Section } from '../../components/Rail';
import { SubTabs } from '../../components/SubTabs';
import { trpc } from '../../lib/trpc';
import type { ClassesView, Place } from '../../lib/adminPath';
import { OpenRecord, useArrival } from '../../components/Jump';
import { Dashboard } from './Dashboard';
import { Students } from './Students';
import { Admissions } from './Admissions';
import { YearView } from './YearView';
import { Structure } from './Structure';
import { Billing } from './Billing';
import { Settings } from './Settings';

/** The year of payments, and the calendar and classes it is built from, as two views of one page. */
function Classes({ place }: { place: Place }) {
  const { t } = useTranslation();
  const [view, setView] = useState<ClassesView>(place.view === 'structure' ? 'structure' : 'year');
  const tabs = (
    <SubTabs<ClassesView>
      label={t('nav.classes')}
      active={view}
      onChange={setView}
      tabs={[{ id: 'year', label: t('nav.year') }, { id: 'structure', label: t('nav.structure') }]}
    />
  );
  return view === 'year' ? <YearView canConfigure tabs={tabs} onSetUpYear={() => setView('structure')} /> : <Structure tabs={tabs} place={place} />;
}

export function AdminApp({ lan }: { lan: boolean }) {
  const utils = trpc.useUtils();
  const { place, setPlace, find, visit } = useArrival('admin', lan);
  const { section, view } = place;
  const setSection = (s: Section) => setPlace({ section: s });
  const onSignedOut = () => void utils.auth.session.invalidate();

  return (
    <WindowsProvider>
      {/* Outside the shell so the chosen school survives moving between tabs — see SchoolTabs.tsx. */}
      <SchoolProvider>
      <AppShell role="admin" items={ADMIN_ITEMS} active={section} onNavigate={(s) => setSection(s as Section)} onFind={find} onSignedOut={onSignedOut}>
        <OpenRecord place={place} />
        <Fragment key={visit}>
        {section === 'dashboard' ? (
          <Dashboard place={place} onNavigate={setSection} />
        ) : section === 'students' ? (
          <Students place={place} />
        ) : section === 'admissions' ? (
          <Admissions place={place} />
        ) : section === 'classes' ? (
          <Classes place={place} />
        ) : section === 'billing' ? (
          <Billing canManagePlans place={place} />
        ) : (
          <Settings start={view} />
        )}
        </Fragment>
      </AppShell>
      </SchoolProvider>
    </WindowsProvider>
  );
}
