import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { buildContainer } from '../src/container/buildContainer.js';
import { mailReady } from '../config/email.js';

test('Railway password reset and order notifications use Brevo HTTPS', async t => {
  const env = {
    BREVO_API_KEY: 'fake-key', MAIL_FROM: 'sender@example.org',
    JWT_SECRET: 'test'.repeat(10), RAILWAY_PUBLIC_DOMAIN: 'market.example.org',
  };
  assert.equal(mailReady({ BREVO_API_KEY: 'fake-key' }), false);
  const user = { id: 1, email: 'test@example.org', passwordHash: 'test', isActive: true };
  const container = buildContainer({ env, overrides: {
    userRepository: () => ({ findByEmail: async () => user }),
    notificationRepository: () => ({ insert: async () => {}, recipient: async () => ({ ...user, wants: true }) }),
  } });
  const server = createApp({ container }).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const request = globalThis.fetch;
  const messages = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    messages.push({ url, key: options.headers['api-key'], ...JSON.parse(options.body) });
    return { ok: true };
  });
  const res = await request('http://127.0.0.1:' + server.address().port + '/api/auth/forgot-password', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: user.email }),
  });
  assert.equal(res.status, 200);
  await container.resolve('notificationService').notifyAndEmail(1, 'NEW_ORDER', 'Order', 'New request', 7);
  assert.equal(messages.length, 2);
  for (const message of messages) {
    assert.equal(message.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(message.key, env.BREVO_API_KEY);
    assert.equal(message.sender.email, env.MAIL_FROM);
    assert.equal(message.to[0].email, user.email);
  }
  assert.ok(messages[0].textContent.includes('https://market.example.org/#reset/'));
  assert.equal(messages[1].textContent, 'New request');
});
