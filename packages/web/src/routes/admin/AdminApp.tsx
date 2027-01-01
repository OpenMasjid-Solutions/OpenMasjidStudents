// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The admin app in the OpenMasjidOS shell (§15): top bar, rail, and windows for records.
 *  Admin-only (§12.4). */
import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WindowsProvider } from '../../components/Windows';
import { SchoolProvider } from '../../components/SchoolTabs';
import { AppShell } from '../../components/AppShell';
import { ADMIN_ITEMS, type Section } from '../../components/Rail';
import { SubTabs } from '../../components/SubTabs';
import { trpc } from '../../lib/trpc';
import type { ClassesView, Place } from '../../lib/adminPath';
import { adoptLook } from '../../lib/appearance';
import { claimed, joinFrame, startBridge } from '../../lib/embed';
import { OpenRecord, useArrival, useReport } from '../../components/Jump';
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
  useReport('classes', view);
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
  const [claim] = useState(() => (lan ? claimed() : ''));
  // Alone and first: the dashboard is waiting to hear from us, and nothing slower may hold this up.
  const dashboard = trpc.settings.dashboardUrl.useQuery(undefined, { enabled: !!claim, retry: false, staleTime: 5 * 60_000 });
  if (claim && dashboard.isPending) return null;
  return <Panel lan={lan} os={joinFrame(claim, dashboard.data?.url)} dashboard={dashboard.data?.url ?? ''} />;
}

/** `os` is the OpenMasjidOS page this is framed in, which draws the top bar, or ''. */
function Panel({ lan, os, dashboard }: { lan: boolean; os: string; dashboard: string }) {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const { place, setPlace, find, goTo, visit } = useArrival('admin', lan);
  const { section, view } = place;
  // The others have parts of their own, and say which.
  useReport(section === 'dashboard' || section === 'students' || section === 'billing' ? section : null, view, visit);
  useEffect(() => {
    if (os) return startBridge(window, os, dashboard, { goTo, look: adoptLook, mayLeave: () => window.confirm(t('common.leaveUnsaved')) });
  }, [os, dashboard]);
  const setSection = (s: Section) => setPlace({ section: s });
  const onSignedOut = () => void utils.auth.session.invalidate();

  return (
    <WindowsProvider>
      {/* Outside the shell so the chosen school survives moving between tabs — see SchoolTabs.tsx. */}
      <SchoolProvider>
      <AppShell role="admin" framed={!!os} items={ADMIN_ITEMS} active={section} onNavigate={(s) => setSection(s as Section)} onFind={find} onSignedOut={onSignedOut}>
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
