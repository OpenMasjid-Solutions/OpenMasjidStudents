// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * What the plain (non-tRPC) routes say when something goes wrong, and that the server starts clean.
 *
 * tRPC scrubs its own errors (errorShape.test.ts). Everything else fell to Fastify's default handler,
 * which sends the thrown message to the caller.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createHttpServer } from '../src/http/server';

let http: FastifyInstance;
const warnings: string[] = [];
const onWarning = (w: Error & { code?: string }) => warnings.push(`${w.code} ${w.message}`);

beforeAll(async () => {
  process.on('warning', onWarning);
  http = createHttpServer('');
  http.post('/echo', async (req) => ({ got: req.body ?? null }));
  http.get('/boom', async () => {
    throw new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed: students.student_code');
  });
  http.get('/named/:names', async (req) => ({ length: (req.params as { names: string }).names.length }));
  await http.ready();
});
afterAll(async () => {
  process.off('warning', onWarning);
  await http.close();
});

const echo = (payload: string) => http.inject({ method: 'POST', url: '/echo', headers: { 'content-type': 'application/json' }, payload });

describe('a request the server cannot use', () => {
  it('answers malformed JSON with a 400 and a plain sentence, not the parser’s own words', async () => {
    const res = await echo('{"childName": "Yusuf", oops');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: { code: 'bad_request', message: 'We could not read that request. Please try again.' } });
  });

  it('answers a body that is too big with a 413 that says so', async () => {
    const res = await echo(JSON.stringify('x'.repeat(1_100_000)));
    expect(res.statusCode).toBe(413);
    expect(res.json()).toEqual({ error: { code: 'too_large', message: 'That is too much to send at once.' } });
  });

  it('never sends the text of an unexpected failure', async () => {
    const res = await http.inject({ method: 'GET', url: '/boom' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: 'internal_error', message: 'Something went wrong at our end. Please try again.' } });
  });

  it('still takes good JSON, and no body at all', async () => {
    expect((await echo('{"a":1}')).json()).toEqual({ got: { a: 1 } });
    expect((await echo('')).json()).toEqual({ got: null });
  });
});

describe('the server options', () => {
  it('takes the long batched path tRPC sends, without a Fastify deprecation warning', async () => {
    // tRPC batches by joining procedure names into one path segment; Fastify's default stops at 100.
    expect((await http.inject({ method: 'GET', url: `/named/${'a'.repeat(2000)}` })).json()).toEqual({ length: 2000 });
    await new Promise((r) => setImmediate(r)); // warnings are emitted on a later tick
    expect(warnings.filter((w) => w.includes('FSTDEP'))).toEqual([]);
  });
});
