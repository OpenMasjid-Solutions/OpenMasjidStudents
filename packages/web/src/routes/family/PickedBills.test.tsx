// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../../lib/i18n';
import { NOTHING_PICKED, PickedBills, pickedPaid, tickLine, type Picking } from './PickedBills';

const show = (s: Picking, familyId = 'fam_1') =>
  renderToStaticMarkup(
    <PickedBills count={Object.values(s.picked).filter(Boolean).length} justPaid={s.paidFamilyId === familyId} processing={s.processing} onClear={() => {}}>
      <b>the card form</b>
    </PickedBills>,
  );
const thanks = renderToStaticMarkup(<>{i18n.t('family.paidOptimistic')}</>);

describe('paying for ticked bills', () => {
  it('still says thank you once the ticks are cleared', () => {
    const ticked = tickLine(NOTHING_PICKED, 'iti_1', true);
    expect(show(ticked)).toContain('the card form');

    const after = pickedPaid('fam_1');
    expect(after.picked).toEqual({}); // the paid lines are not left ticked
    expect(show(after)).toContain(thanks);
    expect(show(after)).not.toContain('the card form');
    // Only the household that paid, for a parent linked to two.
    expect(show(after, 'fam_2')).toBe('');
  });

  it('says a bank payment is on its way, not received', () => {
    const after = show(pickedPaid('fam_1', true));
    expect(after).toContain(renderToStaticMarkup(<>{i18n.t('family.payProcessing')}</>));
    expect(after).not.toContain(thanks);
  });

  it('drops the thank-you when another line is ticked, and says nothing before any payment', () => {
    const again = tickLine(pickedPaid('fam_1'), 'iti_2', true);
    expect(show(again)).not.toContain(thanks);
    expect(show(tickLine(again, 'iti_2', false))).toBe('');
    expect(show(NOTHING_PICKED)).toBe('');
  });
});
