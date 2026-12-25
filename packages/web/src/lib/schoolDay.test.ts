// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** "Last seen" wording and the school's calendar day (0.54.0). */
import { describe, it, expect } from 'vitest';
import { ago, dayOf } from './dates';

describe('ago', () => {
  const now = Date.parse('2026-07-10T12:00:00Z');
  const before = (mins: number) => ago(now - mins * 60_000, now);
  it('reads the way a person would say it', () => {
    expect(before(0)).toBe('this minute');
    expect(before(2)).toMatch(/^2 min/);
    expect(before(120)).toMatch(/^2 hr/);
    expect(before(3 * 1440)).toBe('3 days ago');
    expect(ago(now + 60_000, now)).toBe('this minute'); // the server's clock is a little ahead
  });
});

describe('dayOf', () => {
  it('is the day at the school, not in UTC', () => {
    expect(dayOf(Date.parse('2026-07-02T02:30:00Z'), 'America/New_York')).toBe('2026-07-01');
    expect(dayOf(Date.parse('2026-07-02T02:30:00Z'), 'UTC')).toBe('2026-07-02');
  });
});
