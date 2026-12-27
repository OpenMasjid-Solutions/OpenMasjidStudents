// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Where one of the school's details comes from: typed here ("yours"), or the masjid profile in OpenMasjidOS.
 *  Shows nothing when the masjid profile has no value for it, or when the two are the same. */
import { useTranslation } from 'react-i18next';
import { trpc } from '../lib/trpc';
import { useDashboardUrl } from './OsLink';

type Field = 'name' | 'logo' | 'address' | 'phone' | 'email' | 'website';
interface Choice { follows: boolean; masjid: string; own: string }

export function MasjidChoice({ field, choice, busy = false, error, dashboard, onFollow }: { field: Field; choice?: Choice; busy?: boolean; error?: string; dashboard?: string | null; onFollow: (on: boolean) => void }) {
  const { t } = useTranslation();
  if (!choice?.masjid || (!choice.follows && choice.own === choice.masjid)) return null;
  const { follows, masjid, own } = choice;
  const what = t(`settings.masjidField_${field}`);
  return (
    <div className="hint" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBlockStart: '0.3rem', overflowWrap: 'anywhere' }}>
      {follows ? (
        <>
          <span className="chip">{t('settings.masjidFrom')}</span>
          {dashboard && <a className="link" href={new URL('/settings/profile', dashboard).href} target="_blank" rel="noreferrer">{t('settings.masjidEdit')}</a>}
        </>
      ) : (
        <>
          <span className="chip">{t('settings.masjidYours')}</span>
          {field === 'logo' ? <><span>{t('settings.masjidHasLogo')}</span><img src={masjid} alt="" style={{ maxHeight: '1.8rem', maxWidth: '6rem' }} /></> : <span>{t('settings.masjidHas', { value: masjid })}</span>}
        </>
      )}
      {(!follows || (own && own !== masjid)) && (
        <button type="button" className="btn btn--ghost btn--sm" disabled={busy} aria-label={`${t(follows ? 'settings.masjidUseOwn' : 'settings.masjidUse')} (${what})`} onClick={() => onFollow(!follows)}>
          {follows ? t('settings.masjidUseOwn') : t('settings.masjidUse')}
        </button>
      )}
      {error && <span className="form-error" role="alert">{error}</span>}
    </div>
  );
}

/** `editing` hides the choice while a box is half typed: switching then would throw the typing away. */
export function FromMasjid({ field, editing = false }: { field: Field; editing?: boolean }) {
  const utils = trpc.useUtils();
  const dashboard = useDashboardUrl();
  const choice = trpc.settings.get.useQuery().data?.masjid?.fields[field];
  const follow = trpc.settings.masjidFollow.useMutation({ onSuccess: () => utils.settings.get.invalidate() });
  if (editing) return null;
  return <MasjidChoice field={field} choice={choice} busy={follow.isPending} error={follow.error?.message} dashboard={dashboard} onFollow={(on) => follow.mutate({ field, on })} />;
}

/** The masjid profile disagrees about money or time. Said, never applied: only this button changes it. */
export function MasjidSuggests({ text, button, busy, onAccept }: { text: string; button: string; busy: boolean; onAccept: () => void }) {
  return (
    <div className="notice" style={{ marginBlock: '0.6rem 0' }}>
      {text}{' '}
      <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={onAccept}>{button}</button>
    </div>
  );
}
