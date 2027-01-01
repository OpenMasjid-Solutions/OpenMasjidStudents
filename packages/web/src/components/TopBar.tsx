// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The staff top bar, the same one OpenMasjidOS and its other apps show (§15). An admin opened from OpenMasjidOS
 *  gets the way home and the other apps. Finance, and an install on its own, get this app's name instead. */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppWindow, EllipsisVertical, House, LogOut, Moon, Settings, Sparkles, Sun, User, type LucideIcon } from 'lucide-react';
import { trpc, type RouterOutputs } from '../lib/trpc';
import { cn } from '../lib/cn';
import { prefsStore, usePrefs } from '../lib/prefs';
import { stopFollowing } from '../lib/appearance';
import { AppIcon } from './AppIcon';
import { Clock } from './Clock';
import { MasjidMark } from './Glyphs';
import { appUrl, useDashboardUrl } from './OsLink';
import type { RailItem } from './Rail';
import { Search } from './Search';
import { useWindows } from './Windows';

/** Loaded on demand: it carries the whole CHANGELOG.md, which is read about once per update. */
const WhatsNew = lazy(() => import('./WhatsNew').then((m) => ({ default: m.WhatsNew })));

type App = RouterOutputs['settings']['shell']['apps'][number];
/** The page we are on always has a tab, also when OpenMasjidOS is too old to send a list. */
const SELF: App = { id: 'students', name: 'Students', running: true, self: true };

function AppTabs({ home, apps }: { home: string; apps: App[] }) {
  const { t } = useTranslation();
  return (
    <>
      {(apps.some((a) => a.self) ? apps : [SELF, ...apps]).map((a) => {
        if (a.self)
          return (
            <span key={a.id} className="c-apptab c-apptab--on" role="link" aria-disabled="true" aria-current="page" aria-label={a.name} title={a.name}>
              <AppIcon id="students" />
              <i className="c-dot c-dot--ok" aria-hidden="true" />
            </span>
          );
        const label = a.running ? a.name : t('nav.appOff', { name: a.name });
        return (
          <a key={a.id} className="c-apptab" href={appUrl(home, a.id)} aria-label={label} title={label}>
            <AppIcon id={a.id} />
            <i className={cn('c-dot', a.running ? 'c-dot--ok' : 'c-dot--off')} aria-hidden="true" />
          </a>
        );
      })}
    </>
  );
}

/** On a phone: Home and every app in a row under the bar, which has no room for them. */
export function PhoneApps({ home, apps }: { home: string; apps: App[] }) {
  const { t } = useTranslation();
  const row = useRef<HTMLElement>(null);
  // With many apps, the one that is open can be past the edge.
  useEffect(() => row.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), [apps.length]);
  return (
    <nav ref={row} className="c-phone-apps" aria-label={t('nav.apps')}>
      <a className="c-apptab" href={home} aria-label={t('nav.home')} title={t('nav.home')}>
        <House size={20} strokeWidth={1.5} aria-hidden="true" />
      </a>
      <AppTabs home={home} apps={apps} />
    </nav>
  );
}

/** Which app this is, in a phone's bar. */
const PhoneName = () => (
  <span className="c-brand c-phone-only">
    <AppIcon id="students" size={22} />
    <b>{SELF.name}</b>
  </span>
);

/** Everything before the masjid's name. `home` is the OpenMasjidOS dashboard, or null without one. */
export function BarStart({ home, apps }: { home: string | null; apps: App[] }) {
  const { t } = useTranslation();
  if (!home)
    return (
      <>
        <PhoneName />
        <span className="c-brand c-desk-only">
          <AppIcon id="students" size={22} />
          <b>{t('app.name')}</b>
        </span>
      </>
    );
  return (
    <>
      <PhoneName />
      <a className="c-brand c-desk-only" href={home}>
        <MasjidMark size={22} />
        <b>OpenMasjidOS</b>
      </a>
      <a className="c-apptab c-apptab--home" href={home}>
        <House size={20} strokeWidth={1.5} aria-hidden="true" />
        {t('nav.home')}
      </a>
      <div className="c-apptabs" role="group" aria-label={t('nav.apps')}>
        <AppTabs home={home} apps={apps} />
      </div>
    </>
  );
}

export interface ShellProps {
  role: 'admin' | 'finance';
  items: RailItem[];
  active: string;
  onNavigate: (id: string) => void;
  /** Go to a page the search found, by its `?go=` name (lib/adminPath.ts). */
  onFind: (go: string) => void;
  onSignedOut: () => void;
}

/** A round button in the bar and what it opens. A press on anything inside closes it. */
function BarMenu({ icon: Icon, label, className, children }: { icon: LucideIcon; label: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);
  return (
    <div
      ref={box}
      className={cn('c-menubox', className)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation(); // WindowManager listens on window, and would close the front window too
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button ref={button} type="button" className="c-roundbtn" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
      {open && (
        <div ref={panel} className="c-menu" tabIndex={-1} role="group" aria-label={label} onClick={(e) => (e.target as Element).closest('button, a') && setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

export function TopBar({ role, items, active, onNavigate, onFind, onSignedOut }: ShellProps) {
  const { t } = useTranslation();
  const { windows, open, restore } = useWindows();
  usePrefs(); // the menu below reads the theme off the page
  const home = useDashboardUrl();
  const shell = trpc.settings.shell.useQuery(undefined, { refetchInterval: 30_000 }).data;
  const style = shell?.style;
  useEffect(() => {
    if (style) prefsStore.patch({ style });
  }, [style]);
  const version = trpc.health.useQuery(undefined, { retry: false }).data?.version;
  const logout = trpc.auth.logout.useMutation({ onSettled: onSignedOut });
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const more = items.filter((i) => i.more);

  const openWhatsNew = () =>
    open({
      title: t('whatsNew.title'),
      wide: true,
      dedupeKey: 'whats-new',
      icon: <Sparkles size={15} />,
      node: (
        <Suspense fallback={<p className="empty">{t('common.loading')}</p>}>
          <WhatsNew />
        </Suspense>
      ),
    });

  return (
    <>
      <header className="c-topbar">
        <div className="c-topbar__start">
          <BarStart home={home} apps={shell?.apps ?? []} />
        </div>
        <span className="c-masjid">{shell && <bdi>{shell.name}</bdi>}</span>
        <div className="c-tray">
          <Search role={role} home={home} apps={shell?.apps ?? []} onFind={onFind} />
          {shell && <Clock clock={shell.clock} />}
          {windows.length > 0 && (
            <BarMenu icon={AppWindow} label={t('nav.openWindows')}>
              {windows.map((w) => (
                <button key={w.id} type="button" className="c-menu__item" onClick={() => restore(w.id)}>
                  {w.icon ?? <AppWindow size={16} aria-hidden="true" />}
                  <bdi>{w.title}</bdi>
                </button>
              ))}
            </BarMenu>
          )}
          {(home || more.length > 0) && (
            <BarMenu icon={EllipsisVertical} label={t('nav.more')} className={cn('c-phone-only', more.some((i) => i.id === active) && 'is-here')}>
              {home && (
                <a className="c-menu__item" href={home}>
                  <House size={16} aria-hidden="true" /> {t('nav.home')}
                </a>
              )}
              {more.map(({ id, icon: Icon, labelKey }) => (
                <button key={id} type="button" className="c-menu__item" aria-current={active === id ? 'page' : undefined} onClick={() => onNavigate(id)}>
                  <Icon size={16} aria-hidden="true" /> {t(labelKey)}
                </button>
              ))}
            </BarMenu>
          )}
          <BarMenu icon={User} label={t('profile.menu')}>
            <button type="button" className="c-menu__item" onClick={() => { stopFollowing(); prefsStore.patch({ theme: isDark ? 'light' : 'dark' }); }}>
              {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              {isDark ? t('profile.lightMode') : t('profile.darkMode')}
            </button>
            <button type="button" className="c-menu__item" onClick={openWhatsNew}>
              <Sparkles size={16} aria-hidden="true" /> {t('profile.whatsNew')}
            </button>
            {home && (
              <a className="c-menu__item" href={new URL('/settings', home).href}>
                <Settings size={16} aria-hidden="true" /> {t('profile.osSettings')}
              </a>
            )}
            <hr />
            <button type="button" className="c-menu__item" onClick={() => logout.mutate()}>
              <LogOut size={16} aria-hidden="true" /> {t('profile.signOut')}
            </button>
            {version && <div className="c-menu__foot"><bdi dir="ltr">{t('app.name')} v{version}</bdi></div>}
          </BarMenu>
        </div>
      </header>
      {home && <PhoneApps home={home} apps={shell?.apps ?? []} />}
    </>
  );
}
