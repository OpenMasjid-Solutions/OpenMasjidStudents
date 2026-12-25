// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * What leaving a number box should save, or null for nothing: empty, unreadable, or unchanged.
 *
 * `Number('')` is 0 — finite, and a legal fee and a legal grace period — so a box cleared in order to
 * retype it used to save 0. `scale` is 100 where the box shows a decimal and the server keeps hundredths.
 */
export function numberBoxChange(raw: string, saved: number, scale = 1): number | null {
  const text = raw.trim();
  const n = Math.round(Number(text) * scale);
  return text && Number.isFinite(n) && n !== saved ? n : null;
}
