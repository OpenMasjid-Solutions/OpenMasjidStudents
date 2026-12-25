// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect } from 'vitest';
import { createTRPCClient, httpBatchLink } from '@trpc/client';
import type { AppRouter } from '@openmasjid/students-server';
import { offlineLink } from './offlineLink';
import { queryClient } from './trpc';

const client = (fetch: () => Promise<Response>) =>
  createTRPCClient<AppRouter>({ links: [offlineLink(() => 'No connection.'), httpBatchLink({ url: 'http://app.test/trpc', fetch })] });

describe('what a failed request says', () => {
  it('uses a plain sentence when the server never answered', async () => {
    await expect(client(() => Promise.reject(new TypeError('Failed to fetch'))).health.query()).rejects.toThrow('No connection.');
  });

  it('keeps the server’s own sentence when it did answer', async () => {
    const refused = [{ error: { message: 'That year is closed.', code: -32600, data: { code: 'BAD_REQUEST', httpStatus: 400 } } }];
    await expect(client(async () => new Response(JSON.stringify(refused), { status: 400 })).health.query()).rejects.toThrow('That year is closed.');
  });
});

describe('a save made while offline', () => {
  it('fails straight away instead of waiting to be sent later', () => {
    expect(queryClient.getDefaultOptions().mutations?.networkMode).toBe('always');
  });
});
