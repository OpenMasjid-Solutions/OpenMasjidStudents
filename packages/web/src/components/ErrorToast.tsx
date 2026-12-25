// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TRPCClientError } from '@trpc/client';

/** Shows a failed action that its own screen did not catch. Without it, the button simply did nothing. */
export function ErrorToast() {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  useEffect(() => {
    const onReject = (e: PromiseRejectionEvent) => {
      if (!(e.reason instanceof TRPCClientError)) return;
      e.preventDefault();
      setMessage(e.reason.message);
    };
    window.addEventListener('unhandledrejection', onReject);
    return () => window.removeEventListener('unhandledrejection', onReject);
  }, []);

  return (
    <div className="toast-wrap" role="alert">
      {message && (
        <div className="toast toast--error glass-raised">
          {message}{' '}
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMessage('')}>{t('common.close')}</button>
        </div>
      )}
    </div>
  );
}
