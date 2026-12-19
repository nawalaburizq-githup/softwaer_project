import { useState } from 'react';
import { api, toNum, toStr } from '../api.js';
import { useApp } from '../context.jsx';
import { OFFER, COND } from '../constants.js';

const empty = { title: '', description: '', categoryId: '', majorId: '', universityId: '', courseCode: '', courseName: '',
  isbn: '', author: '', coverImageUrl: '', price: '', condition: 'GOOD', offerType: 'SALE' };

export default function ProductForm({ initial, onSubmit, submitLabel }) {
  const { ref, flash } = useApp();
  const [f, setF] = useState(() => ({ ...empty, ...Object.fromEntries(Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ''])),
    condition: initial?.itemCondition ?? initial?.condition ?? 'GOOD' }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // External API: fill title/author/cover from Open Library, the student reviews before saving
  async function lookup() {
    try {
      const b = await api(`/external/books/${encodeURIComponent(f.isbn)}`);
      setF((x) => ({ ...x, title: b.title || x.title, author: b.author || x.author, coverImageUrl: b.coverImageUrl || x.coverImageUrl }));
      flash('تم جلب بيانات الكتاب، راجعها قبل الحفظ');
    } catch (e) { flash(e.message, true); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await onSubmit({
        title: f.title, description: toStr(f.description), categoryId: toNum(f.categoryId), majorId: toNum(f.majorId),
        universityId: toNum(f.universityId), courseCode: toStr(f.courseCode), courseName: toStr(f.courseName),
        isbn: toStr(f.isbn), author: toStr(f.author), coverImageUrl: toStr(f.coverImageUrl),
        price: toNum(f.price), condition: f.condition, offerType: f.offerType,
      });
    } catch (e2) { setErr(e2.message); setBusy(false); }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <label>ISBN (اختياري)
        <div className="row"><input value={f.isbn} onChange={set('isbn')} dir="ltr" />
          <button type="button" onClick={lookup} disabled={!f.isbn}>جلب بيانات الكتاب</button></div></label>
      <label>العنوان<input required maxLength={200} value={f.title} onChange={set('title')} /></label>
      <label>المؤلف<input value={f.author} onChange={set('author')} /></label>
      <label>رابط صورة الغلاف<input value={f.coverImageUrl} onChange={set('coverImageUrl')} dir="ltr" /></label>
      <label>الوصف<textarea rows={3} value={f.description} onChange={set('description')} /></label>
      <div className="two">
        <label>التصنيف<select required value={f.categoryId} onChange={set('categoryId')}><option value="">اختر</option>
          {ref.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>التخصص<select value={f.majorId} onChange={set('majorId')}><option value="">—</option>
          {ref.majors.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label>الجامعة<select value={f.universityId} onChange={set('universityId')}><option value="">—</option>
          {ref.universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label>رمز المادة<input value={f.courseCode} onChange={set('courseCode')} dir="ltr" /></label>
      </div>
      <label>اسم المادة<input value={f.courseName} onChange={set('courseName')} /></label>
      <div className="two">
        <label>نوع العرض<select value={f.offerType} onChange={set('offerType')}>
          {Object.entries(OFFER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>الحالة<select value={f.condition} onChange={set('condition')}>
          {Object.entries(COND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {f.offerType === 'SALE' && <label>السعر (₪)<input type="number" min="0" step="0.01" required value={f.price} onChange={set('price')} /></label>}
      {err && <p className="error">{err}</p>}
      <button className="primary" disabled={busy}>{busy ? '…' : submitLabel}</button>
    </form>
  );
}
