// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { leaversToWithdraw } from './leavers';

describe('who a rollover withdraws', () => {
  it('drops a tick for a child who is no longer on the leavers list', () => {
    const ticked = { stu_yusuf: true, stu_maryam: true };
    expect(leaversToWithdraw([{ id: 'stu_yusuf' }, { id: 'stu_maryam' }], ticked)).toEqual(['stu_yusuf', 'stu_maryam']);
    // Maryam's class was changed on the step before, so she is staying.
    expect(leaversToWithdraw([{ id: 'stu_yusuf' }], ticked)).toEqual(['stu_yusuf']);
  });
  it('withdraws nobody who was not ticked', () => {
    expect(leaversToWithdraw([{ id: 'stu_yusuf' }, { id: 'stu_maryam' }], { stu_yusuf: false })).toEqual([]);
  });
});
