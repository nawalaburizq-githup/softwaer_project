import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { NotificationRepository } from '../src/repositories/NotificationRepository.js';
import { createNotificationService } from '../src/services/notify.js';

test('notifications scope reads and updates to the signed-in user', async () => {
  const id = new ObjectId();
  const calls = [];
  const collection = {
    find(filter) { calls.push(filter); return this; },
    sort() { return this; },
    skip(value) { assert.equal(value, 10); return this; },
    limit(value) { assert.equal(value, 5); return this; },
    toArray() { return [{ _id: id, read: false }]; },
    countDocuments(filter) { calls.push(filter); return 1; },
    updateOne(filter, update) { calls.push(filter); assert.deepEqual(update, { $set: { read: true } }); },
    updateMany(filter, update) { calls.push(filter); assert.deepEqual(update, { $set: { read: true } }); },
  };
  const repo = new NotificationRepository({ mongo: () => ({ collection: () => collection }) });
  const service = createNotificationService(repo);
  const rows = await service.list(8, { page: 2, size: 5 });
  assert.deepEqual(rows, [{ id: String(id), read: false }]);
  assert.equal(await service.unreadCount(8), 1);
  await service.markRead(8, String(id));
  await service.markAllRead(8);
  assert.deepEqual(calls, [
    { userId: 8 }, { userId: 8, read: false },
    { userId: 8, _id: id }, { userId: 8, read: false },
  ]);
});

test('a delivery error cannot turn a committed order into a failed request', async t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const service = createNotificationService({
    async insert() { throw new Error('unavailable'); },
    async recipient() { throw new Error('unavailable'); },
  });
  await service.notifyAndEmail(2, 'NEW_ORDER', 'Subject', 'Body', 7);
  assert.equal(warn.mock.callCount(), 2);
});
