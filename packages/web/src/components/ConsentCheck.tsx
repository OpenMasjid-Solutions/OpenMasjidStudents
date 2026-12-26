// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * "Please check medical consent for these students." Admin only, like the field itself (§5).
 *
 * The admission form used to save a parent's "No" as "Yes". The app must not change those records by
 * itself, so this names the children, opens each record, and leaves the checking to a person. Shows nothing
 * on an install the bug never touched, and goes away once every record is corrected or marked as checked.
 */
import { useTranslation } from 'react-i18next';
import { IdCard } from 'lucide-react';
import { trpc } from '../lib/trpc';
import { useWindows } from './Windows';
import { StudentRecord } from './StudentRecord';

interface Kid { id: string; fullName: string }

export function ConsentNotice({ kids, busy = false, error, onOpen, onDone }: { kids: Kid[]; busy?: boolean; error?: string; onOpen: (kid: Kid) => void; onDone: () => void }) {
  const { t } = useTranslation();
  if (!kids.length) return null;
  return (
    <div className="notice notice--warn" role="status" style={{ marginBlockEnd: '0.8rem' }}>
      <strong>{t('admissions.consentTitle')}</strong>
      <p style={{ marginBlock: '0.35rem' }}>{t('admissions.consentBody')}</p>
      <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', listStyle: 'none', padding: 0, marginBlock: '0.5rem' }}>
        {kids.map((k) => (
          <li key={k.id}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onOpen(k)}><IdCard size={13} /> {k.fullName}</button>
          </li>
        ))}
      </ul>
      {error && <p className="form-error">{error}</p>}
      <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={onDone}>{t('admissions.consentDone')}</button>
    </div>
  );
}

export function ConsentCheck() {
  const { t } = useTranslation();
  const { open } = useWindows();
  const utils = trpc.useUtils();
  const kids = trpc.admissions.consentCheck.useQuery().data ?? [];
  const dismiss = trpc.admissions.consentCheckDismiss.useMutation({ onSuccess: () => utils.admissions.consentCheck.invalidate() });
  return (
    <ConsentNotice
      kids={kids}
      busy={dismiss.isPending}
      error={dismiss.error?.message}
      // The same window, and the same key, as a record opened from the household.
      onOpen={(k) => open({ title: k.fullName, dedupeKey: `record:${k.id}`, icon: <IdCard size={15} />, node: <StudentRecord studentId={k.id} /> })}
      onDone={() => { if (window.confirm(t('admissions.consentConfirm'))) dismiss.mutate({ ids: kids.map((k) => k.id) }); }}
    />
  );
}
