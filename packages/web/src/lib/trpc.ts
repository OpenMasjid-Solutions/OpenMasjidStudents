// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * Typed tRPC client. We import ONLY the server's AppRouter TYPE (CLAUDE.md §6, §8),
 * so the UI is end-to-end type-safe with zero runtime coupling to the server bundle.
 */
import { createTRPCReact } from '@trpc/react-query';
import { httpBatchLink } from '@trpc/client';
import type { inferRouterOutputs } from '@trpc/server';
import { QueryClient } from '@tanstack/react-query';
import type { AppRouter } from '@openmasjid/students-server';
import { withBase } from './base';
import i18n from './i18n';
import { offlineLink } from './offlineLink';

export const trpc = createTRPCReact<AppRouter>();

/** Inferred output types for a procedure, e.g. RouterOutputs['admissions']['list'][number]. */
export type RouterOutputs = inferRouterOutputs<AppRouter>;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false },
    // Offline, the default holds a save back in silence and sends it whenever the network returns. Fail it now, and say so.
    mutations: { networkMode: 'always' },
  },
});

// Same-origin in production; Vite proxies /trpc → the server (:8080) in dev. withBase keeps the
// tunnel prefix (e.g. /students/trpc) when the OS serves us behind its Cloudflare tunnel.
export const trpcClient = trpc.createClient({
  links: [offlineLink(() => i18n.t('status.noAnswer')), httpBatchLink({ url: withBase('/trpc') })],
});
