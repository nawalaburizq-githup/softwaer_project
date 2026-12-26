import { HttpError } from '../utils.js';

function inbox(user) {
  if (user.role === 'ADMIN') return {};
  if (user.role === 'MODERATOR') return { to: 'mod' };
  throw new HttpError(403, 'ليست لديك صلاحية');
}

export function createSupportService(repo) {
  async function list(filter, page) {
    const rows = await repo.list(filter, page);
    return rows.map(({ _id, ...message }) => ({ id: String(_id), ...message }));
  }

  return {
    async submit(userId, data) {
      const message = { ...data, from: userId, status: 'open', createdAt: new Date() };
      const { insertedId } = await repo.insert(message);
      return { id: String(insertedId), ...message };
    },
    mine: (userId, page) => list({ from: userId }, page),
    inbox: (user, page) => list(inbox(user), page),
    async resolve(user, id, reply) {
      const result = await repo.resolve(id, inbox(user), user.id, reply);
      if (!result.matchedCount) throw new HttpError(404, 'الرسالة غير موجودة أو تمت معالجتها');
    },
  };
}
