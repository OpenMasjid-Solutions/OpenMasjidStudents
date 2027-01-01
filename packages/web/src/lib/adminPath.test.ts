// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { arrivalFor, pathOf, placeFor } from './adminPath';
import { entryPath } from './base';

const admin = (search: string, path = '/') => arrivalFor('admin', path, search);
const finance = (search: string, path = '/') => arrivalFor('finance', path, search);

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

describe('pathOf', () => {
  it('is an address that opens the same page again', () => {
    for (const p of ['/', '/students', '/admissions', '/admissions/readmission', '/classes/year', '/billing', '/billing/plans', '/settings/school', '/settings/students', '/settings/team'])
      expect(pathOf(placeFor(p)), p).toBe(p);
    expect(pathOf(placeFor('/structure'))).toBe('/classes/structure');
    expect(pathOf({ section: 'settings', view: 'nope' })).toBe('/');
  });
});

describe('the page a link names', () => {
  // Every target the other apps may link to, word for word from the shared contract.
  const TARGETS: Record<string, object> = {
    dashboard: { section: 'dashboard' },
    students: { section: 'students' },
    admissions: { section: 'admissions' },
    'admissions/readmission': { section: 'admissions', view: 'readmission' },
    'classes/year': { section: 'classes', view: 'year' },
    'classes/structure': { section: 'classes', view: 'structure' },
    billing: { section: 'billing' },
    'billing/record-payment': { section: 'billing', view: 'record-payment' },
    'billing/plans': { section: 'billing', view: 'plans' },
    'billing/items': { section: 'billing', view: 'items' },
    'billing/charges': { section: 'billing', view: 'charges' },
    'billing/invoices': { section: 'billing', view: 'invoices' },
    'billing/sync': { section: 'billing', view: 'sync' },
    attendance: { section: 'dashboard' },
    'settings/school': { section: 'settings', view: 'details' },
    'settings/school/wording': { section: 'settings', view: 'wording' },
    'settings/students/fields': { section: 'settings', view: 'fields' },
    'settings/students/admissions': { section: 'settings', view: 'admissions' },
    'settings/messages/emails': { section: 'settings', view: 'emails' },
    'settings/messages/whatsapp': { section: 'settings', view: 'whatsapp' },
    'settings/messages/alerts': { section: 'settings', view: 'alerts' },
    'settings/payments': { section: 'settings', view: 'payments' },
    'settings/team': { section: 'settings', view: 'team' },
    'settings/advanced': { section: 'settings', view: 'advanced' },
  };
  it.each(Object.entries(TARGETS))('%s', (go, place) => {
    expect(admin(`?go=${go}`)).toEqual(place);
    expect(admin(`?go=${encodeURIComponent(go)}`)).toEqual(place);
  });

  it('wins over the path, so /students/ can be the address we are shared under', () => {
    expect(admin('?go=billing', '/students')).toEqual({ section: 'billing' });
  });

  it('opens the nearest page and says so when the name is not one we have', () => {
    expect(admin('?go=billing/refund-everyone')).toEqual({ section: 'billing', gone: true });
    expect(admin('?go=settings/nope/deeper')).toEqual({ section: 'settings', gone: true });
    for (const go of ['nope', 'constructor', '__proto__', '//evil.example', '']) expect(admin(`?go=${go}`)).toEqual({ section: 'dashboard', gone: true });
  });
});

describe('the item a link opens', () => {
  it('puts each one on its own page', () => {
    expect(admin('?go=students&open=family:fam_x1')).toEqual({ section: 'students', open: { kind: 'family', id: 'fam_x1' } });
    expect(admin('?open=student:stu_1')).toEqual({ section: 'students', open: { kind: 'student', id: 'stu_1' } });
    expect(admin('?open=inquiry:inq_1')).toEqual({ section: 'admissions', open: { kind: 'inquiry', id: 'inq_1' } });
    expect(admin('?go=admissions&open=add')).toMatchObject({ section: 'admissions', open: { kind: 'add' } });
    for (const kind of ['add', 'import', 'siblings', 'welcome-message']) expect(admin(`?open=${kind}`)).toMatchObject({ section: 'students', open: { kind } });
    for (const kind of ['bill-many', 'mid-year']) expect(admin(`?open=${kind}`)).toMatchObject({ section: 'billing', open: { kind } });
    expect(admin('?go=classes&open=new-year')).toMatchObject({ section: 'classes', view: 'structure', open: { kind: 'new-year' } });
    expect(admin('?open=setup')).toMatchObject({ section: 'dashboard', open: { kind: 'setup' } });
  });

  it('opens nothing it does not know, or that carries more than an id', () => {
    for (const open of ['delete', 'refund:pay_1', 'family', 'family:', 'add:5000', 'family:Yusuf Ismail', 'family:a/../b', 'family:<b>', 'constructor', `family:${'x'.repeat(65)}`]) {
      const place = admin(`?go=students&open=${encodeURIComponent(open)}`);
      expect(place, open).toEqual({ section: 'students', gone: true });
    }
  });

  it('carries nothing else from the address: no amount, no student, no action', () => {
    expect(admin('?go=billing/record-payment&amount=5000&student=stu_1&submit=1')).toEqual({ section: 'billing', view: 'record-payment' });
  });
});

describe('finance', () => {
  it('reaches its own three pages', () => {
    expect(finance('?go=billing/invoices')).toEqual({ section: 'billing', view: 'invoices' });
    expect(finance('?go=classes/year')).toEqual({ section: 'classes', view: 'year' });
    expect(finance('?go=students&open=family:fam_1')).toMatchObject({ section: 'students', open: { kind: 'family' } });
    expect(finance('?open=bill-many')).toMatchObject({ open: { kind: 'bill-many' } });
  });

  it('lands on Billing, with nothing open, for anything only an admin may see', () => {
    for (const s of ['', '?go=dashboard', '?go=settings/team', '?go=admissions', '?go=classes/structure', '?open=inquiry:inq_1', '?go=students&open=add', '?open=import', '?open=siblings', '?open=welcome-message', '?open=mid-year', '?open=new-year', '?open=setup']) {
      expect(finance(s), s).toEqual({ section: 'billing' });
    }
  });
});

describe('the /students address on the masjid network', () => {
  // Shared online as /students, the app is still at the ROOT of its own port on the LAN. Taking the prefix off
  // there turned a link to the Students tab into the Dashboard.
  it('is the Students tab there, and the front page online', () => {
    expect(placeFor(entryPath('/students', true, '/students'))).toEqual({ section: 'students' });
    expect(placeFor(entryPath('/students', false, '/students'))).toEqual({ section: 'dashboard' });
  });
  it('leaves every other address alone', () => {
    for (const lan of [true, false]) {
      expect(entryPath('/students/', lan, '/students')).toBe('/');
      expect(entryPath('/students/billing', lan, '/students')).toBe('/billing');
      expect(entryPath('/billing', lan, '/students')).toBe('/billing');
      expect(entryPath('/students', lan, '')).toBe('/students');
    }
  });
});
