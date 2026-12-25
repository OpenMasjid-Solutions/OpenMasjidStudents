// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Who a rollover withdraws: ticked AND still on the leavers list the office is looking at.
 *
 * A tick outlives the list. Tick a child, go back and send their class somewhere else, and they are no
 * longer offered as a leaver — but the tick was still there, and withdrew a child nobody could see.
 */
export function leaversToWithdraw(leavers: readonly { id: string }[], ticked: Record<string, boolean>): string[] {
  return leavers.filter((s) => ticked[s.id]).map((s) => s.id);
}
