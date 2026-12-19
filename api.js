const BASE = import.meta.env.VITE_API_URL || '';

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) });
  } catch {
    throw new Error('تعذّر الاتصال بالخادم');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.message || 'حدث خطأ');
    e.status = res.status;
    throw e;
  }
  return data;
}

export const toNum = (v) => (v === '' || v == null ? null : Number(v));
export const toStr = (v) => (v === '' || v == null ? null : v);
