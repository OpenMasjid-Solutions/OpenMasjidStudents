// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Everything around a staff page: top bar, rail and windows, laid out as OpenMasjidOS lays out its own (§15).
 *  Only `.c-main` scrolls. Needs a WindowsProvider above it, and `.staff-console` (App.tsx) for its colors. */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppWindow } from 'lucide-react';
import { Rail } from './Rail';
import { TopBar, type ShellProps } from './TopBar';
import { WindowManager } from './WindowManager';
import { useWindows } from './Windows';
import { cn } from '../lib/cn';

/** The way back to a minimized window without the top bar's menu of them. */
function Minimized() {
  const { t } = useTranslation();
  const { windows, restore } = useWindows();
  const down = windows.filter((w) => w.minimized);
  if (!down.length) return null;
  return (
    <div className="c-minimized" role="group" aria-label={t('nav.openWindows')}>
      {down.map((w) => (
        <button key={w.id} type="button" className="btn btn--sm" onClick={() => restore(w.id)}>
          {w.icon ?? <AppWindow size={15} aria-hidden="true" />}
          <bdi>{w.title}</bdi>
        </button>
      ))}
    </div>
  );
}

/** `framed`: inside OpenMasjidOS's page, whose own top bar is above this one's place. */
export function AppShell({ children, framed = false, ...shell }: ShellProps & { framed?: boolean; children: ReactNode }) {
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
      <div className={cn('c-shell', framed && 'c-shell--framed')}>
        <button type="button" className="c-skip" onClick={() => main.current?.focus()}>{t('nav.skip')}</button>
        {!framed && <TopBar {...shell} />}
        <Rail items={items} active={active} onNavigate={onNavigate} />
        <main ref={main} className="c-main" tabIndex={-1}>{children}</main>
        {framed && <Minimized />}
      </div>
      {/* Outside the shell's grid: a window goes above all of it. */}
      <WindowManager />
    </>
  );
}
