// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Which tab an address opens. The app has no router: the address is read once, when somebody arrives. */
import type { Section } from '../components/Dock';

export type ClassesView = 'year' | 'structure';
export interface Place {
  section: Section;
  /** Which half of Classes, or which Settings section, when the address names one. */
  view?: ClassesView | 'team';
}

/** `year`, `structure` and `staff` were tabs of their own until 0.54.0, so their names still work. */
const PLACES: Record<string, Place> = {
  dashboard: { section: 'dashboard' },
  students: { section: 'students' },
  admissions: { section: 'admissions' },
  classes: { section: 'classes' },
  year: { section: 'classes', view: 'year' },
  structure: { section: 'classes', view: 'structure' },
  billing: { section: 'billing' },
  staff: { section: 'settings', view: 'team' },
  settings: { section: 'settings' },
};

/** `path` is the address without the mount prefix (`stripBase`). Anything unknown is the Dashboard. */
export function placeFor(path: string): Place {
  const name = path.replace(/^\/+|\/+$/g, '').toLowerCase();
  return Object.hasOwn(PLACES, name) ? PLACES[name]! : { section: 'dashboard' };
}
