// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { monthLabel } from './months';

describe('monthLabel', () => {
  it('reads a period as a month, and leaves anything else alone', () => {
    expect(monthLabel('2026-07')).toBe('Jul 2026');
    expect(monthLabel('2026-13')).toBe('2026-13');
    expect(monthLabel('carry-in')).toBe('carry-in');
  });
});
