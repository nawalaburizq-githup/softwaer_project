
import { ObjectId } from 'mongodb';
import { mongoDb, pool } from '../db.js';
import { sendEmail } from '../../config/email.js';

export async function notify(userId, type, message, refId = null) {
  try {
    await mongoDb().collection('notifications').insertOne({ userId, type, message, refId, read: false, createdAt: new Date() });
  } catch (err) {
    console.warn("Notification storage failed", err.name);
  }
}

/** In-app notification + e-mail unless the user turned e-mail notifications off. */
export async function notifyAndEmail(userId, type, subject, message, refId) {
  await notify(userId, type, message, refId);
  const { rows: [u] } = await pool.query(
    `SELECT u.email, u.full_name, COALESCE(p.email_notifications, TRUE) AS wants
     FROM users u LEFT JOIN user_preferences p ON p.user_id = u.id WHERE u.id = $1`, [userId]);
  if (u?.wants) await sendEmail(u.email, u.full_name, subject, message);
}

export const listNotifications = (userId, page, size) =>
  mongoDb().collection('notifications').find({ userId }).sort({ createdAt: -1 }).skip(page * size).limit(size).toArray();

export const unreadCount = (userId) => mongoDb().collection('notifications').countDocuments({ userId, read: false });

export const markRead = (userId, id) =>
  ObjectId.isValid(id) && mongoDb().collection('notifications').updateOne({ _id: new ObjectId(id), userId }, { $set: { read: true } });

export const markAllRead = (userId) => mongoDb().collection('notifications').updateMany({ userId, read: false }, { $set: { read: true } });
