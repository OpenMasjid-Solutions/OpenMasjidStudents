// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { observable } from '@trpc/server/observable';
import type { TRPCLink } from '@trpc/client';
import type { AnyTRPCRouter } from '@trpc/server';

/**
 * A request that never got an answer from our server fails with the browser's own words ("Failed to
 * fetch"). Every screen prints the message it is given, so the plain sentence is put in here, once.
 */
export function offlineLink<R extends AnyTRPCRouter>(sentence: () => string): TRPCLink<R> {
  return () => ({ op, next }) =>
    observable((observer) =>
      next(op).subscribe({
        next: (v) => observer.next(v),
        complete: () => observer.complete(),
        error: (e) => {
          if (!e.data) e.message = sentence();
          observer.error(e);
        },
      }),
    );
}
