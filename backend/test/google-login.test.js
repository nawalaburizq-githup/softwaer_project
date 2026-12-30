import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { createAuthExtraRoutes } from '../src/routes/authExtra.js';
import { errorHandler } from '../src/utils.js';

test('Google enrollment requires a unique student number once and keeps staff out', async t => {
  let user;
  const profile = { sub: '123', email_verified: true, email: 'person@gmail.com' };
  const dependencies = {
    env: { GOOGLE_CLIENT_ID: 'test-client' },
    userRepository: {
      findByEmail: async () => user,
      findByStudentNumber: async number => number === '111111',
      createStudent: async data => (user = { ...data, id: 1, role: 'STUDENT', isActive: true }),
    },
    passwordHasher: { hash: async () => 'test-hash' },
    tokenService: { sign: () => 'session' },
  };
  const router = createAuthExtraRoutes({ resolve: key => dependencies[key] }, { google: async () => profile });
  const server = express().use(express.json(), router, errorHandler).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const login = studentNumber => fetch('http://127.0.0.1:' + server.address().port + '/google', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ credential: 'x'.repeat(30), studentNumber }),
  });
  assert.deepEqual(await (await login()).json(), { needsStudentNumber: true });
  assert.equal((await login('111111')).status, 409);
  assert.equal((await (await login('000123')).json()).user.studentNumber, '000123');
  assert.equal((await (await login()).json()).token, 'session');
  user.role = 'ADMIN';
  assert.equal((await login()).status, 403);
  profile.email_verified = false;
  assert.equal((await login()).status, 401);
});
