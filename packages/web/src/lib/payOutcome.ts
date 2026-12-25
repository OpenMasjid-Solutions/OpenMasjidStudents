// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
export type PayOutcome = 'paid' | 'processing' | 'failed';

/**
 * What to tell a parent once Stripe's form closes. Only `succeeded` is money received: a bank payment sits
 * at `processing` for days and can still bounce, and an answer we do not have must not read as a thank-you.
 */
export function payOutcome(status: string | null | undefined): PayOutcome {
  if (status === 'succeeded') return 'paid';
  if (status === 'requires_payment_method' || status === 'canceled') return 'failed';
  return 'processing';
}
