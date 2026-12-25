// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions

/** Which look Stripe's card form gets, so it matches the page instead of always being dark. */
export function stripeTheme(): 'night' | 'stripe' {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'stripe' : 'night';
}
