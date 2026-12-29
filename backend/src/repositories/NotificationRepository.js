import { ObjectId } from 'mongodb';

export class NotificationRepository {
  constructor({ db, mongo }) {
    this.db = db;
    this.collection = () => mongo().collection('notifications');
  }

  insert(doc) { return this.collection().insertOne(doc); }

  async recipient(userId) {
    const { rows } = await this.db.query(
      `SELECT u.email, u.full_name, COALESCE(p.email_notifications, TRUE) AS wants
       FROM users u LEFT JOIN user_preferences p ON p.user_id = u.id WHERE u.id = $1`, [userId]);
    return rows[0];
  }

  list(userId, page, size) {
    return this.collection().find({ userId }).sort({ createdAt: -1, _id: -1 }).skip(page * size).limit(size).toArray();
  }

  unreadCount(userId) {
    return this.collection().countDocuments({ userId, read: false });
  }

  markRead(userId, id) {
    return this.collection().updateOne({ _id: new ObjectId(id), userId }, { $set: { read: true } });
  }

  markAllRead(userId) {
    return this.collection().updateMany({ userId, read: false }, { $set: { read: true } });
  }
}
