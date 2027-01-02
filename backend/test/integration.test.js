process.env.JWT_SECRET = 'test-only'.repeat(5);
import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoClient } from 'mongodb';

process.env.EMAIL_USER = 'sender@example.test';
process.env.EMAIL_PASS = 'mock';
process.env.MONGODB_URI = 'mongodb://localhost';
const { transporter } = await import('../config/email.js');
const { connectMongo, pool } = await import('../src/db.js');
const { buildContainer } = await import('../src/container/buildContainer.js');
const { notifyAndEmail } = buildContainer({ db: pool, env: process.env }).resolve('notificationService');
const { createApp } = await import('../src/app.js');

test('order notifications respect email preferences and tolerate SMTP failure', async t => {
  const notices = [];
  const collection = { createIndex() {}, insertOne(doc) { notices.push(doc); } };
  t.mock.method(MongoClient.prototype, 'connect', async () => {});
  t.mock.method(MongoClient.prototype, 'db', () => ({ collection: () => collection }));
  await connectMongo();
  const user = { email: 'owner@example.test', full_name: 'Owner', wants: true };
  t.mock.method(pool, 'query', async () => ({ rows: [user] }));
  const send = t.mock.method(transporter, 'sendMail', async () => ({}));
  const notify = () => notifyAndEmail(2, 'NEW_ORDER', 'New order', 'Test', 42);
  await notify();
  const message = send.mock.calls[0].arguments[0];
  assert.equal(message.to.address, user.email);
  assert.equal(message.subject, 'New order');
  assert.equal(message.text, 'Test');
  user.wants = false;
  await notify();
  assert.equal(send.mock.callCount(), 1);
  user.wants = true;
  send.mock.mockImplementation(async () => { throw new Error('mock'); });
  const warn = t.mock.method(console, 'warn', () => {});
  await notify();
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(notices.length, 3);
});

test('API readiness and order authentication', async t => {
  for (const ready of [false, true]) {
    const server = createApp({ ready }).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await new Promise(resolve => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /UniMarket/);
    const scripts = [...html.matchAll(/src="(main-[^"]+\.js)"/g)];
    const sheets = [...html.matchAll(/href="(styles-[^"]+\.css)"/g)];
    assert.ok(scripts.length && sheets.length, 'Expected compiled Angular assets');
    for (const asset of [scripts[0][1], sheets[0][1], 'assets/icon.svg']) {
      assert.ok(html.includes(asset));
      assert.equal((await fetch(base + '/' + asset)).status, 200);
    }
    assert.equal((await fetch(base + '/backend/.env')).status, 404);
    assert.equal((await fetch(base + '/api/health')).status, ready ? 200 : 503);
    assert.equal((await fetch(base + '/api/orders/mine')).status, ready ? 401 : 503);
  }
});
