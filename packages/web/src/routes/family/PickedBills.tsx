// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Paying for ticked bill lines, and the thank-you that follows.
 *
 * The pay form shows its own thank-you, but it only exists while something is ticked — and paying clears
 * the ticks. So the thank-you vanished with the form the moment the card went through, which reads as
 * "nothing happened" and invites a second payment. Who was just thanked is kept here instead.
 */
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface Picking {
  /** Bill lines ticked to pay, by line id. */
  picked: Record<string, boolean>;
  /** The household whose ticked lines were just paid. */
  paidFamilyId: string | null;
}
export const NOTHING_PICKED: Picking = { picked: {}, paidFamilyId: null };
/** Ticking again starts a new payment, so the last thank-you goes. */
export const tickLine = (s: Picking, itemId: string, on: boolean): Picking => ({ picked: { ...s.picked, [itemId]: on }, paidFamilyId: null });
export const pickedPaid = (familyId: string): Picking => ({ picked: {}, paidFamilyId: familyId });

export function PickedBills({ count, justPaid, onClear, children }: { count: number; justPaid: boolean; onClear: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  if (count > 0) {
    return (
      <div className="pay-picked glass-raised">
        <span>{t('family.chosenCount', { count })}</span>
        <button type="button" className="link-btn" onClick={onClear}>{t('common.clear')}</button>
        {children}
      </div>
    );
  }
  return justPaid ? <div className="notice notice--ok" role="status">{t('family.paidOptimistic')}</div> : null;
}
