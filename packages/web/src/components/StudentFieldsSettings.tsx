// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * WHICH FIELDS THIS MADRASAH KEEPS about a child (0.52.0, CLAUDE.md §4a Phase 1).
 *
 * A fixed catalog with switches — **not** user-defined custom fields, which stay out of scope (§4 ❌):
 * a masjid adding its own columns is a different product with a different validation, import, export
 * and privacy story. The catalog, the defaults and the role allow-list all live server-side in
 * `people/fields.ts`; this panel renders what that returns and never holds a copy.
 *
 * Two things this screen has to say out loud, because getting either wrong is how an office is
 * surprised by its own data:
 *
 *  1. **The medical fields are different.** §14 read "no medical fields" for the life of the project
 *     and was amended on conditions — admin only, off until asked for, never parent-facing, never in a
 *     log or an alert. So they are a panel of their own and the conditions are printed above them.
 *  2. **Switching a field off HIDES it, it does not erase it.** `holdsData` comes back per field so
 *     this can say which ones actually have something in them, and the confirmation names it. An
 *     office that believes "off" means "deleted" has made a data decision it did not intend.
 */
import { useTranslation } from 'react-i18next';
import { Stethoscope } from 'lucide-react';
import { trpc } from '../lib/trpc';
import { SaveNote, SwitchRow, Warn, useSave } from './SettingsUI';

export function StudentFieldsSettings() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const q = trpc.people.studentFieldsGet.useQuery();
  const set = trpc.people.studentFieldsSet.useMutation();
  const save = useSave();

  if (!q.data) return <p className="muted">{t('common.loading')}</p>;
  const fields = q.data.fields;

  /**
   * Switching OFF a field that holds data asks first, and the question names the field.
   *
   * The dialog says what will actually happen (§15) — hidden, not erased — because the two are
   * genuinely different and the word "off" does not distinguish them.
   */
  function toggle(f: (typeof fields)[number], on: boolean) {
    if (!on && f.holdsData && !window.confirm(t('settings.fieldsHideConfirm', { field: t(`record.field.${f.key}`) }))) return;
    void save.run(async () => {
      await set.mutateAsync({ keys: fields.filter((x) => (x.key === f.key ? on : x.enabled)).map((x) => x.key) });
      await Promise.all([utils.people.studentFieldsGet.invalidate(), utils.people.studentGet.invalidate(), utils.people.familyGet.invalidate(), utils.admissions.settingsGet.invalidate()]);
    });
  }

  const row = (f: (typeof fields)[number]) => (
    <SwitchRow
      key={f.key}
      title={t(`record.field.${f.key}`)}
      hint={t(`settings.fieldHint.${f.key}`)}
      // Only said when it is true, and only for a field being hidden: "nothing recorded yet" is noise.
      tag={f.holdsData && !f.enabled && <span className="chip">{t('settings.fieldsHolds')}</span>}
      checked={f.enabled}
      disabled={save.busy}
      onChange={(on) => toggle(f, on)}
    />
  );
  const medical = fields.filter((f) => f.sensitivity === 'medical');

  return (
    <>
      <section className="panel glass">
        <h2 className="panel-title">{t('settings.fields')}</h2>
        <p className="panel-lead">{t('settings.fieldsHint')}</p>
        {fields.filter((f) => f.sensitivity === 'ordinary').map(row)}
        <SaveNote note={save.note} />
      </section>

      {medical.length > 0 && (
        <section className="panel glass">
          <h2 className="panel-title"><Stethoscope size={16} aria-hidden="true" /> {t('record.medical')}</h2>
          <Warn title={t('settings.fieldsMedicalTitle')}>{t('settings.fieldsMedicalHint')}</Warn>
          {medical.map(row)}
          <SaveNote note={save.note} />
        </section>
      )}
    </>
  );
}
