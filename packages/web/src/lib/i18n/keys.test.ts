// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** A key that is not in en.json reaches the screen as itself: a button that reads "billing.void". */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import i18n from './index';

const src = fileURLToPath(new URL('../..', import.meta.url));
const code = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => readFileSync(join(src, f), 'utf8')).join('\n');
const used = [...new Set([...code.matchAll(/\bt\(\s*'([^']+)'/g)].map((m) => m[1]))];

describe('wording', () => {
  it('exists for every key the screens ask for', () => {
    expect(used.length).toBeGreaterThan(800);
    expect(used.filter((k) => !i18n.exists(k) && !i18n.exists(k, { count: 2 }))).toEqual([]);
  });
});
