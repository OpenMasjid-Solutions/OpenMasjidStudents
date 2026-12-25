// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The bare HTTP server: limits, the mount prefix, JSON parsing, and what an error says to a caller.
 *
 * Apart from index.ts, which boots the whole app on import, so the tests can drive the real thing.
 */
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { makeLog } from '../logger';
import { mountRewriter } from './basePath';

const log = makeLog('http');

export function createHttpServer(basePath: string): FastifyInstance {
  const app = Fastify({
    logger: false, // we log ourselves and never log secrets (CLAUDE.md §14)
    bodyLimit: 1_048_576, // 1 MiB JSON cap (uploads get their own limit later)
    // tRPC httpBatchLink batches queries into ONE GET whose path is the comma-joined
    // procedure list (e.g. records.fieldDefsList,records.notesForStudent,…). Fastify's
    // default maxParamLength (100) truncates that to a 414, silently failing the batch —
    // so raise it. (Caught by driving the student detail in a browser; createCaller tests
    // bypass HTTP and never hit this.)
    routerOptions: { maxParamLength: 5000 },
    // Base-path awareness (manifest tunnel: true): when OpenMasjidOS exposes us behind its
    // Cloudflare tunnel it forwards the FULL admin-chosen path prefix (e.g. /students)
    // WITHOUT stripping it, so requests arrive as /students/trpc, /students/assets/x,
    // /students/api/stripe/webhook, etc. We strip it here, before routing, so every route
    // below stays written at the root and works identically on the LAN (no prefix) and
    // behind the tunnel. Empty prefix = nothing to strip (standalone). (Mirrors the family
    // pattern in OpenMasjidDonations.)
    //
    // Through the tunnel the prefix is read off the request itself (`mountOf` says why: the env mirror
    // is empty for an app that is not shared, so opening it from the remote dashboard was a white
    // screen). Each request's prefix is remembered, so the shell, the cookie Path and every URL built
    // for that request use the one it actually arrived under.
    rewriteUrl: mountRewriter(basePath),
  });

  // Tolerate an empty JSON body (some clients POST no body) — parse it to `undefined` rather than
  // erroring; all other JSON routes get the parsed object. (There is no Stripe webhook, so we no
  // longer need the exact raw bytes for signature verification.)
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    if (!body) return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      // The caller's mistake, not ours: without a status Fastify calls it a 500.
      done(Object.assign(new Error('malformed JSON body'), { statusCode: 400 }), undefined);
    }
  });

  /**
   * NO RAW ERROR REACHES A USER (§15) on the plain routes either. tRPC has its own formatter
   * (trpc/trpc.ts); these fell to Fastify's default, which answers with the thrown message — a parser
   * complaint quoting the body, or a database error naming columns. Same shape as `/fabric/*` errors.
   */
  app.setErrorHandler((err: FastifyError, req, reply) => {
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    // The route's pattern, never the URL: a link token can sit in the query string (§14).
    if (status === 500) log.error('unhandled error in a route', { route: req.routeOptions.url, message: err.message });
    const [code, message] =
      status === 500
        ? ['internal_error', 'Something went wrong at our end. Please try again.']
        : status === 413
          ? ['too_large', 'That is too much to send at once.']
          : ['bad_request', 'We could not read that request. Please try again.'];
    return reply.code(status).send({ error: { code, message } });
  });

  return app;
}
