// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The way from this app to the OpenMasjidOS dashboard. For ADMINS ONLY: finance and parents have no account
 *  there, so for them (and on a standalone install) these are plain words. The server refuses them too. */
import { trpc } from '../lib/trpc';

export function useDashboardUrl(): string | null {
  const session = trpc.auth.session.useQuery(undefined, { retry: false }).data;
  const role = session?.authenticated ? session.user.role : null;
  return trpc.settings.dashboardUrl.useQuery(undefined, { enabled: role === 'admin', staleTime: 5 * 60_000 }).data?.url ?? null;
}

/** The OpenMasjidOS pages we send an admin to. A version too old to have one opens its dashboard. */
export type OsPage = '/settings/profile' | '/settings/payments' | '/settings/email' | '/settings/remote' | '/settings/whatsapp' | '/settings/advanced' | '/alerts';

/** Another app, through OpenMasjidOS, which is the one that knows where that app lives. */
export const appUrl = (dashboard: string, app: string) => new URL(`/open/${encodeURIComponent(app)}`, dashboard).href;
/** One page of it. */
export const openAppUrl = (dashboard: string, app: string, to: string) => `${appUrl(dashboard, app)}?to=${encodeURIComponent(to)}`;

/** A sentence, with the first "OpenMasjidOS" in it made a link to the page that helps. */
export function OsText({ children, to = '/' }: { children: string; to?: OsPage | '/' }) {
  const dashboard = useDashboardUrl();
  const url = dashboard && new URL(to, dashboard).href;
  const at = children.indexOf('OpenMasjidOS');
  if (!url || at < 0) return <>{children}</>;
  return (
    <>
      {children.slice(0, at)}
      <a className="link" href={url}>OpenMasjidOS</a>
      {children.slice(at + 'OpenMasjidOS'.length)}
    </>
  );
}
