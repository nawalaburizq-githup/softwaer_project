import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

/** Shared state: logged-in user, favorites, reference data and a toast message. */
export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [favIds, setFavIds] = useState(new Set());
  const [ref, setRef] = useState({ categories: [], majors: [], universities: [] });
  const [toast, setToast] = useState(null);

  const flash = useCallback((msg, error = false) => {
    setToast({ msg, error });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadFavs = useCallback(async () => {
    try { setFavIds(new Set((await api('/favorites')).map((p) => p.id))); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [categories, majors, universities] = await Promise.all([api('/ref/categories'), api('/ref/majors'), api('/ref/universities')]);
        setRef({ categories, majors, universities });
      } catch { /* shown by pages */ }
      if (localStorage.getItem('token')) {
        try { setUser(await api('/me')); await loadFavs(); } catch { localStorage.removeItem('token'); }
      }
      setReady(true);
    })();
  }, [loadFavs]);

  const authenticate = async (path, body) => {
    const r = await api(path, { method: 'POST', body });
    localStorage.setItem('token', r.token);
    setUser(r.user);
    loadFavs();
  };
  const logout = () => { localStorage.removeItem('token'); setUser(null); setFavIds(new Set()); };

  const toggleFav = async (id) => {
    const has = favIds.has(id);
    await api(`/favorites/${id}`, { method: has ? 'DELETE' : 'PUT' });
    setFavIds((s) => { const n = new Set(s); has ? n.delete(id) : n.add(id); return n; });
  };

  return (
    <Ctx.Provider value={{ user, ready, ref, favIds, toggleFav, flash, toast, login: (b) => authenticate('/auth/login', b), register: (b) => authenticate('/auth/register', b), logout }}>
      {children}
    </Ctx.Provider>
  );
}
