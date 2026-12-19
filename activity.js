import { mongoDb } from '../db.js';

/** MongoDB activity log. Logging must never break the main request. */
export async function logActivity(userId, action, entity, entityId, meta = {}) {
  try {
    await mongoDb().collection('activity_logs').insertOne({ userId, action, entity, entityId, meta, createdAt: new Date() });
  } catch (e) { console.warn('activity log failed:', e.message); }
}
