export function createNotificationService(repo, sendEmail) {
  async function notify(userId, type, message, refId = null) {
    try {
      await repo.insert({ userId, type, message, refId, read: false, createdAt: new Date() });
    } catch (err) {
      console.warn('Notification storage failed', err.name);
    }
  }

  async function notifyAndEmail(userId, type, subject, message, refId) {
    await notify(userId, type, message, refId);
    // An order has already committed. Mail failures must not cause a duplicate submission.
    try {
      const u = await repo.recipient(userId);
      if (u?.wants) await sendEmail(u.email, u.full_name, subject, message);
    } catch (err) {
      console.warn('Notification delivery failed', err.name);
    }
  }

  return {
    notify, notifyAndEmail,
    async list(userId, { page, size }) {
      const rows = await repo.list(userId, page, size);
      return rows.map(({ _id, ...n }) => ({ id: String(_id), ...n }));
    },
    unreadCount: id => repo.unreadCount(id),
    markRead: (userId, id) => repo.markRead(userId, id),
    markAllRead: id => repo.markAllRead(id),
  };
}
