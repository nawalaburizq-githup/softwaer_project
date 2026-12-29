import { camel, HttpError } from '../utils.js';

export function createAccountService(favorites, preferences, savePreferences) {
  return {
    listFavorites: async id => camel(await favorites.list(id)),
    async addFavorite(id, productId) {
      if (!await favorites.add(id, productId)) throw new HttpError(404, 'الغرض غير موجود');
    },
    removeFavorite: (id, productId) => favorites.remove(id, productId),
    preferences: id => preferences.read(id),
    savePreferences,
  };
}
