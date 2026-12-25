// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * "Please check medical consent for these children." Admin only, like the field itself (§5).
 *
 * The admission form used to save a parent's "No" as "Yes". The app must not change those records by
 * itself, so this names the children and leaves the checking to a person. Shows nothing on an install the
 * bug never touched, and goes away once an admin says they have checked.
 */
import { useTranslation } from 'react-i18next';
import { trpc } from '../lib/trpc';

export function ConsentCheck() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const check = trpc.admissions.consentCheck.useQuery();
  const dismiss = trpc.admissions.consentCheckDismiss.useMutation({ onSuccess: () => utils.admissions.consentCheck.invalidate() });
  const kids = check.data ?? [];
  if (!kids.length) return null;
  return (
    <div className="notice notice--warn" role="status" style={{ marginBlockEnd: '0.8rem' }}>
      <strong>{t('admissions.consentTitle')}</strong>
      <p style={{ marginBlock: '0.35rem' }}>{t('admissions.consentBody')}</p>
      <p style={{ marginBlock: '0.35rem' }}>{kids.map((k) => k.fullName).join(', ')}</p>
      {dismiss.isError && <p className="form-error">{dismiss.error.message}</p>}
      <button type="button" className="btn btn--ghost btn--sm" disabled={dismiss.isPending} onClick={() => dismiss.mutate({ ids: kids.map((k) => k.id) })}>
        {t('admissions.consentDone')}
      </button>
    </div>
  );
}
