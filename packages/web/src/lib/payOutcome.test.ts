// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { payOutcome } from './payOutcome';

describe('what a parent is told after paying', () => {
  it('says received only when Stripe has the money', () => {
    expect(payOutcome('succeeded')).toBe('paid');
    for (const s of ['processing', 'requires_action', undefined, null]) expect(payOutcome(s)).toBe('processing');
    for (const s of ['requires_payment_method', 'canceled']) expect(payOutcome(s)).toBe('failed');
  });
});
