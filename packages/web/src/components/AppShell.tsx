// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Everything around a staff page: top bar, rail and windows, laid out as OpenMasjidOS lays out its own (§15).
 *  Only `.c-main` scrolls. Needs a WindowsProvider above it, and `.staff-console` (App.tsx) for its colors. */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Rail } from './Rail';
import { TopBar, type ShellProps } from './TopBar';
import { WindowManager } from './WindowManager';

export function AppShell({ children, ...shell }: ShellProps & { children: ReactNode }) {
  const { items, active, onNavigate } = shell;
  const { t } = useTranslation();
  const main = useRef<HTMLElement>(null);
  const last = useRef(active);
  // The scroller stays mounted, so a new page would open as far down as the last one was left. Not on arrival:
  // a link may have just scrolled to its own panel. Layout, so it is before the new page scrolls to one.
  useLayoutEffect(() => {
    if (last.current === active) return;
    last.current = active;
    main.current?.scrollTo(0, 0);
  }, [active]);

  return (
    <>
      <div className="c-shell">
        <button type="button" className="c-skip" onClick={() => main.current?.focus()}>{t('nav.skip')}</button>
        <TopBar {...shell} />
        <Rail items={items} active={active} onNavigate={onNavigate} />
        <main ref={main} className="c-main" tabIndex={-1}>{children}</main>
      </div>
      {/* Outside the shell's grid: a window goes above all of it. */}
      <WindowManager />
    </>
  );
}
