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

/** A sentence, with the first "OpenMasjidOS" in it made a link. */
export function OsText({ children }: { children: string }) {
  const url = useDashboardUrl();
  const at = children.indexOf('OpenMasjidOS');
  if (!url || at < 0) return <>{children}</>;
  return (
    <>
      {children.slice(0, at)}
      <a className="link" href={url} target="_blank" rel="noreferrer">OpenMasjidOS</a>
      {children.slice(at + 'OpenMasjidOS'.length)}
    </>
  );
}
