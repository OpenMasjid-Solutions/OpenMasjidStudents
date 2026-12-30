// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Everything around a staff page: top bar, rail and windows, laid out as OpenMasjidOS lays out its own (§15).
 *  Only `.c-main` scrolls. Needs a WindowsProvider above it, and `.staff-console` (App.tsx) for its colors. */
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Rail, type RailItem } from './Rail';
import { TopBar } from './TopBar';
import { WindowManager } from './WindowManager';

export function AppShell({
  items,
  active,
  onNavigate,
  onSignedOut,
  children,
}: {
  items: RailItem[];
  active: string;
  onNavigate: (id: string) => void;
  onSignedOut: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const main = useRef<HTMLElement>(null);
  const last = useRef(active);
  // The scroller stays mounted, so a new page would open as far down as the last one was left. Not on arrival:
  // a link may have just scrolled to its own panel.
  useEffect(() => {
    if (last.current === active) return;
    last.current = active;
    main.current?.scrollTo(0, 0);
  }, [active]);

  return (
    <>
      <div className="c-shell">
        <button type="button" className="c-skip" onClick={() => main.current?.focus()}>{t('nav.skip')}</button>
        <TopBar items={items} active={active} onNavigate={onNavigate} onSignedOut={onSignedOut} />
        <Rail items={items} active={active} onNavigate={onNavigate} />
        <main ref={main} className="c-main" tabIndex={-1}>{children}</main>
      </div>
      {/* Outside the shell's grid: a window goes above all of it. */}
      <WindowManager />
    </>
  );
}
