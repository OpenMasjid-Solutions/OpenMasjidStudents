// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * A TEMPORARY PASSWORD OPENS NOTHING BUT THE CHANGE-PASSWORD DOOR (§12, §14).
 *
 * The forced change was a screen in the browser. The server answered every other call, so whoever read a
 * temporary password off a sticky note could work the API with it and never be asked for a new one.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyCookie from '@fastify/cookie';
import { freshApp, makeCtx } from './harness';
import { sessions, users } from '../src/db/schema';

let app: Awaited<ReturnType<typeof freshApp>>;
let http: FastifyInstance;
const TEMP = 'temporary-password-1';
const OWN = 'a-password-of-their-own';

beforeAll(async () => {
  app = await freshApp();
  const { registerStatementRoutes } = await import('../src/billing/statementRoutes');
  http = Fastify();
  await http.register(fastifyCookie);
  registerStatementRoutes(http);
  await http.ready();
});
afterAll(() => http.close());
beforeEach(() => {
  for (const t of [sessions, users]) app.dbmod.db.delete(t).run();
});

/** A new finance account, signed in with the temporary password an admin typed for them. */
async function newStaff() {
  const admin = app.appRouter.createCaller(makeCtx({ session: { role: 'admin', source: 'sso', username: 'office' } }).ctx);
  const { id } = await admin.staff.create({ username: 'fatima', role: 'finance', tempPassword: TEMP });
  const { token } = app.sessionsMod.createSession({ userId: id, role: 'finance', source: 'local', username: 'fatima' });
  const as = () => app.appRouter.createCaller(makeCtx({ token, session: app.sessionsMod.getSession(token) }).ctx);
  const print = () => http.inject({ method: 'GET', url: '/sheets/ids/all', headers: { cookie: `${app.sessionsMod.COOKIE}=${token}` } });
  return { as, print };
}

describe('an account on a temporary password', () => {
  it('is refused the app and the printed sheets until it chooses its own', async () => {
    const { as, print } = await newStaff();
    await expect(as().people.directory()).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'Please choose a new password first.' });
    expect((await print()).statusCode).toBe(403);

    // The screen that asks for a new one can still tell that it is needed, and can do it.
    expect(await as().auth.session()).toMatchObject({ authenticated: true, user: { mustChangePassword: true } });
    await as().auth.changePassword({ currentPassword: TEMP, newPassword: OWN });

    await expect(as().people.directory()).resolves.toBeDefined();
    expect((await print()).statusCode).toBe(200);
  });

  it('can still sign out', async () => {
    const { as } = await newStaff();
    await expect(as().auth.logout()).resolves.toEqual({ ok: true });
    expect(app.dbmod.db.select().from(sessions).all()).toHaveLength(0);
  });
});
