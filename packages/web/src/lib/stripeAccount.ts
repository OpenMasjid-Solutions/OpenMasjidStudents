// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { useTranslation } from 'react-i18next';
import { trpc } from './trpc';

/**
 * Save which Stripe account takes tuition, asking first when that would wipe families' saved cards.
 *
 * The SERVER decides whether there is anything to lose and answers CONFLICT, so Settings and the first-run
 * setup cannot disagree about when to ask. `save` returns null when the admin backs out.
 */
export function useSaveStripeAccount() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const mutation = trpc.settings.stripeAccountSet.useMutation();
  async function save(accountId: string) {
    try {
      return await mutation.mutateAsync({ accountId });
    } catch (e) {
      if ((e as { data?: { code?: string } }).data?.code !== 'CONFLICT') throw e;
      const { saved } = await utils.settings.stripeAccountsGet.fetch();
      if (!window.confirm(t('settings.accountSwitchConfirm', saved))) return null;
      return mutation.mutateAsync({ accountId, confirmed: true });
    }
  }
  return { save, isPending: mutation.isPending };
}
