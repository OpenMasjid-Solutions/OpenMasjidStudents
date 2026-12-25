// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { placeFor } from './adminPath';

describe('placeFor', () => {
  it('sends the names of the old tabs to where they live now', () => {
    expect(placeFor('/year')).toEqual({ section: 'classes', view: 'year' });
    expect(placeFor('/structure')).toEqual({ section: 'classes', view: 'structure' });
    expect(placeFor('/staff/')).toEqual({ section: 'settings', view: 'team' });
  });

  it('opens a tab by its own name', () => {
    expect(placeFor('/Billing')).toEqual({ section: 'billing' });
  });

  it('falls back to the Dashboard, including for names every object has', () => {
    for (const p of ['/', '', '/nope', '/constructor']) expect(placeFor(p)).toEqual({ section: 'dashboard' });
  });
});
