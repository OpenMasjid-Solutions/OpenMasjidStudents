// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The staff pages: down the side on a computer, along the bottom on a phone. The look is OpenMasjidOS's own
 *  rail (§15). There is no router, so an item is a button. Each role's app passes its own `items`. */
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarRange, GraduationCap, Inbox, Layers, LayoutGrid, Settings as SettingsIcon, Wallet, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';

export type Section = 'dashboard' | 'students' | 'admissions' | 'classes' | 'billing' | 'settings';
/** Finance runs billing, and READS the year view and the student roster (§5). */
export type FinanceSection = 'billing' | 'year' | 'students';

export interface RailItem {
  id: string;
  icon: LucideIcon;
  /** i18n key for the label. */
  labelKey: string;
  /** Set apart at the end of the rail. On a phone it is in the top bar's "More" menu instead, while there is one. */
  more?: true;
}

/** Five at most without `more`: that is what the bottom of a phone holds. */
export const ADMIN_ITEMS: RailItem[] = [
  { id: 'dashboard', icon: LayoutGrid, labelKey: 'nav.dashboard' },
  { id: 'students', icon: GraduationCap, labelKey: 'nav.students' },
  // Beside Students: an inquiry becomes a student, and the two are worked in the same half-hour. Admin only.
  { id: 'admissions', icon: Inbox, labelKey: 'nav.admissions' },
  { id: 'classes', icon: Layers, labelKey: 'nav.classes' },
  { id: 'billing', icon: Wallet, labelKey: 'nav.billing' },
  { id: 'settings', icon: SettingsIcon, labelKey: 'nav.settings', more: true },
];

export const FINANCE_ITEMS: RailItem[] = [
  { id: 'billing', icon: Wallet, labelKey: 'nav.billing' },
  { id: 'students', icon: GraduationCap, labelKey: 'nav.students' },
  { id: 'year', icon: CalendarRange, labelKey: 'nav.year' },
];

export function Rail({ items, active, onNavigate }: { items: RailItem[]; active: string; onNavigate: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <nav className="c-rail" aria-label={t('nav.primary')}>
      {items.map(({ id, icon: Icon, labelKey, more }) => (
        <Fragment key={id}>
          {more && <hr aria-hidden="true" />}
          <button type="button" className={cn('c-rail__item', more && 'c-rail__item--more')} aria-current={active === id ? 'page' : undefined} onClick={() => onNavigate(id)}>
            <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
            <span className="c-rail__label">{t(labelKey)}</span>
          </button>
        </Fragment>
      ))}
    </nav>
  );
}
