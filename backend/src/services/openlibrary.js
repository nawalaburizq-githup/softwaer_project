import { HttpError } from '../utils.js';

/** External service #2: book details by ISBN from Open Library. */
export async function lookupIsbn(raw) {
  const isbn = String(raw || '').replace(/[\s-]/g, '');
  if (!/^(\d{9}[\dXx]|\d{13})$/.test(isbn)) throw new HttpError(400, 'ISBN غير صالح');
  let data;
  try {
    const r = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    data = await r.json();
  } catch { throw new HttpError(502, 'تعذّر الاتصال بخدمة Open Library'); }
  const b = data[`ISBN:${isbn}`];
  if (!b) throw new HttpError(404, 'لا توجد معلومات لهذا الـ ISBN، أدخل البيانات يدوياً');
  return {
    isbn,
    title: b.title ?? null,
    author: b.authors?.[0]?.name ?? null,
    publisher: b.publishers?.[0]?.name ?? null,
    publishDate: b.publish_date ?? null,
    coverImageUrl: b.cover?.large ?? b.cover?.medium ?? null,
  };
}
