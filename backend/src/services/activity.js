export function createActivityLogger(repository) {
  return async function logActivity(userId, action, entity, entityId, meta = {}) {
    try {
      await repository.insert({ userId, action, entity, entityId, meta, createdAt: new Date() });
    } catch (e) {
      console.warn('Activity log failed', e.name);
    }
  };
}
