// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { numberBoxChange } from './numberBox';

describe('leaving a settings number box', () => {
  it('saves nothing when the box was cleared — an empty fee is not a fee of zero', () => {
    expect(numberBoxChange('', 290, 100)).toBeNull();
    expect(numberBoxChange('   ', 7)).toBeNull();
  });
  it('still saves a zero somebody typed', () => {
    expect(numberBoxChange('0', 7)).toBe(0);
    expect(numberBoxChange('0.00', 30, 100)).toBe(0);
  });
  it('saves a new value in the units the server keeps, and nothing when it did not change', () => {
    expect(numberBoxChange('2.9', 250, 100)).toBe(290);
    expect(numberBoxChange('2.90', 290, 100)).toBeNull();
    expect(numberBoxChange('14', 7)).toBe(14);
    expect(numberBoxChange('abc', 7)).toBeNull();
  });
});
