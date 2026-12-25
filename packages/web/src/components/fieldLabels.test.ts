// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * A box with no name is announced as "edit text", and tapping its label does nothing. So a label either
 * wraps its box or points at it with `htmlFor`; `<label className="label">` on its own does neither.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const src = fileURLToPath(new URL('..', import.meta.url));
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));

describe('form labels', () => {
  it('always belong to a box', () => {
    const loose = files.flatMap((f) =>
      (readFileSync(join(src, f), 'utf8').match(/<label className="label"[^>]*>/g) ?? []).filter((tag) => !tag.includes('htmlFor')).map((tag) => `${f}: ${tag}`),
    );
    expect(files.length).toBeGreaterThan(40);
    expect(loose).toEqual([]);
  });
});
