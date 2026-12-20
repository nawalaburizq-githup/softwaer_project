const KEY = { ads: 'mk5_ads', reqs: 'mk5_reqs', favs: 'mk5_favs', notes: 'mk5_notes', reps: 'mk5_reps', prefs: 'mk5_prefs', user: 'mk5_user', users: 'mk5_users', msgs: 'mk5_msgs', theme: 'mk5_theme' };
const CATS = ['كتاب', 'سلايدات'];
const OFFERS = ['استعارة', 'تبادل'];
const CONDS = ['جديد', 'جيد', 'مقبول'];
const FORMS = ['مطبوعة', 'ملف إلكتروني'];
const PERIODS = ['أسبوع', 'أسبوعان', 'شهر', 'فصل دراسي', 'نتفق عليها'];
const MAJORS = ['تكنولوجيا المعلومات', 'الهندسة', 'العلوم', 'الاقتصاد والإدارة', 'التربية', 'أخرى'];
const REASONS = ['إعلان مخالف', 'معلومات غير صحيحة', 'إعلان مكرر', 'سبب آخر'];
const ROLE = { student: 'طالب', moderator: 'مشرف', admin: 'مدير النظام' };
const RSTATUS = { pending: 'بانتظار الرد', accepted: 'تم القبول', rejected: 'تم الرفض', done: 'تم التسليم', returned: 'انتهى الطلب' };
const VERB = { 'استعارة': 'استعارة', 'تبادل': 'تبادل' };
const PER = 5;
const THEMES = { olive: ['زيتي', '#4d5a2c'], orange: ['برتقالي', '#b85509'], gray: ['رمادي', '#55544f'] };
const LOGIN = {
  student: { title: 'تسجيل الدخول كطالب', hint: 'بالرقم الجامعي وكلمة المرور' },
  moderator: { title: 'تسجيل الدخول كمشرف', hint: 'بالبريد الإلكتروني وكلمة المرور' },
  admin: { title: 'تسجيل الدخول كمدير نظام', hint: 'بالبريد الإلكتروني وكلمة المرور' }
};
const CONTACT = {
  mod: {
    title: 'تواصل مع المشرف',
    hint: 'للإبلاغ عن إعلان أو مستخدم مخالف، أو لإرسال ملاحظة على المحتوى.',
    kinds: ['بلاغ عن إعلان', 'بلاغ عن مستخدم', 'ملاحظة على المحتوى']
  },
  admin: {
    title: 'تواصل مع مدير النظام',
    hint: 'للمشاكل التقنية مثل أعطال الصفحات أو تسجيل الدخول أو وصول الإشعارات.',
    kinds: ['مشكلة في تسجيل الدخول', 'خلل في إحدى الصفحات', 'إشعارات لا تصل', 'مشكلة أخرى']
  }
};

const STAFF = [
  { uid: '900000001', email: 'mod@unimarket.edu', pass: 'mod@2026', name: 'المشرف', role: 'moderator' },
  { uid: '900000002', email: 'admin@unimarket.edu', pass: 'admin@2026', name: 'مدير النظام', role: 'admin' }
];
const allUsers = () => STAFF.concat(load(KEY.users, []));

['mk2_items', 'mk2_reqs', 'mk2_user', 'mk3_items', 'mk3_reqs', 'mk3_user', 'mk4_ads', 'mk4_reqs', 'mk4_favs', 'mk4_notes', 'mk4_reps', 'mk4_prefs', 'mk4_user'].forEach(k => localStorage.removeItem(k));

function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }
function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

const db = {
  ads: () => load(KEY.ads, []), setAds: v => save(KEY.ads, v),
  reqs: () => load(KEY.reqs, []), setReqs: v => save(KEY.reqs, v),
  notes: () => load(KEY.notes, []), setNotes: v => save(KEY.notes, v),
  reps: () => load(KEY.reps, []), setReps: v => save(KEY.reps, v),
  favs: () => load(KEY.favs, {}), prefs: () => load(KEY.prefs, {}),
  msgs: () => load(KEY.msgs, []), setMsgs: v => save(KEY.msgs, v),
  user() { const id = load(KEY.user, null); return allUsers().find(u => u.uid === id) || null; }
};

(function () {
  const l = load(KEY.ads, []);
  if (!l.some(a => 'isbn' in a || 'price' in a || a.offer === 'بيع' || !CATS.includes(a.cat))) return;
  l.forEach(a => {
    delete a.isbn; delete a.price;
    if (a.offer === 'بيع') a.offer = 'استعارة';
    if (!CATS.includes(a.cat)) a.cat = 'كتاب';
    a.doctor = a.doctor || '';
  });
  save(KEY.ads, l);
})();

const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nameOf = uid => (allUsers().find(u => u.uid === uid) || { name: 'طالب' }).name;
const isStaff = u => u && u.role !== 'student';
const myPrefs = () => { const u = db.user(); return (u && db.prefs()[u.uid]) || {}; };
const setTitle = t => { $('#title').textContent = t; document.title = t + ' - UniMarket'; };
const ACTIVE = ['pending', 'accepted', 'done'];
const availLabel = a => ({ available: 'متاح', reserved: 'محجوز', hidden: 'مخفي من الإدارة', done: a.offer === 'استعارة' ? 'مُعار حالياً' : 'تم التبادل' }[a.status]);
const availHint = a => ({
  available: a.offer === 'استعارة' ? 'يمكنك طلب استعارته الآن' : 'يمكنك اقتراح تبادل الآن',
  reserved: 'تم قبول طلب أحد الطلاب وهو بانتظار التسليم',
  hidden: 'هذا الإعلان غير ظاهر للطلاب',
  done: a.offer === 'استعارة' ? 'سيعود متاحاً عندما يُرجَع إلى صاحبه' : 'تم التبادل ولم يعد متاحاً'
}[a.status]);
const reqLabel = a => a.offer === 'تبادل' ? 'اقترح تبادلاً' : 'اطلب استعارة';
const activeReq = (adId, uid) => db.reqs().find(r => r.adId === adId && r.by === uid && ACTIVE.includes(r.status));

function toast(text, bad, act) {
  let n = $('#notice');
  if (!n) { n = document.createElement('div'); n.id = 'notice'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
  n.innerHTML = '';
  const t = document.createElement('span'); t.textContent = text; n.appendChild(t);
  if (act) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = act.label;
    b.onclick = () => { n.className = ''; act.fn(); };
    n.appendChild(b);
  }
  n.className = 'show' + (bad ? ' bad' : '') + (act ? ' act' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => n.className = '', act ? 6000 : 3000);
}

function push(to, text, link) {
  const l = db.notes(), id = Date.now() + Math.random();
  l.unshift({ id, to, text, link: link || '', date: new Date().toLocaleDateString('ar-EG'), read: false });
  db.setNotes(l);
  return id;
}

function needLogin() {
  if (db.user()) return false;
  toast('سجّل الدخول أولاً', true); location.hash = 'me'; return true;
}

const S = { q: '', cat: '', offer: '', sort: 'rel', av: 'av', page: 1, tab: '' };

function score(a) {
  const k = S.q.trim().toLowerCase(), p = myPrefs();
  let s = 0;
  if (k && a.title.toLowerCase().includes(k)) s += 4;
  if (k && (a.doctor || '').toLowerCase().includes(k)) s += 3;
  if (p.major && a.major === p.major) s += 2;
  if (p.uni && a.uni && a.uni.includes(p.uni)) s += 1;
  if (S.offer && a.offer === S.offer) s += 1;
  return s;
}

function filtered() {
  const k = S.q.trim().toLowerCase();
  const r = db.ads().filter(a => a.status !== 'hidden' && (S.av === 'all' || a.status === 'available') && (!S.cat || a.cat === S.cat) && (!S.offer || a.offer === S.offer) &&
    (!k || [a.title, a.major, a.doctor || '', a.want || ''].some(x => x.toLowerCase().includes(k))));
  const av = a => a.status === 'available' ? 0 : 1;
  if (S.sort === 'new') r.sort((a, b) => av(a) - av(b) || b.id - a.id);
  else r.sort((a, b) => av(a) - av(b) || score(b) - score(a) || b.id - a.id);
  return r;
}

function reqUI(a, u, big) {
  if (u && a.ownerId === u.uid) return '<span class="note">إعلانك</span>';
  const r = u && activeReq(a.id, u.uid);
  if (r) return `<span class="pill ${r.status}">${RSTATUS[r.status]}</span>` +
    (r.status === 'pending' || r.status === 'accepted' ? `<button class="btn ghost" data-act="cancel" data-rid="${r.id}">إلغاء الطلب</button>` : '');
  if (a.status === 'available') return `<button class="btn ${big ? 'solid' : 'solid-s'}" data-act="req" data-id="${a.id}">${reqLabel(a)}</button>`;
  return '<button class="btn" disabled>غير متاح حالياً</button>';
}

function card(a) {
  const u = db.user(), f = u && (db.favs()[u.uid] || []).includes(a.id);
  return `<li class="row ad">
    <div class="info">
      <h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
      <p class="meta">${esc(a.cat)} - ${esc(a.cond)} - ${esc(a.major)}</p>
      ${a.doctor ? `<p class="note">الدكتور: ${esc(a.doctor)}</p>` : ''}
      ${a.offer === 'تبادل' && a.want ? `<p class="want">يريد بالمقابل: <b>${esc(a.want)}</b></p>` : ''}
      ${a.offer === 'استعارة' && a.period ? `<p class="note">مدة الاستعارة: ${esc(a.period)}</p>` : ''}
      <p class="note">${a.uni ? esc(a.uni) + ' - ' : ''}من ${esc(nameOf(a.ownerId))}</p>
    </div>
    <div class="side">
      <span class="tag ${a.offer === 'تبادل' ? 'sale' : 'ok'}">${esc(a.offer)}</span>
      <button class="heart ${f ? 'on' : ''}" data-act="fav" data-id="${a.id}" aria-label="المفضلة">${f ? '♥' : '♡'}</button>
    </div>
    <div class="ad-foot"><span class="avail ${a.status}">${availLabel(a)}</span><span class="ad-req">${reqUI(a, u, false)}</span></div>
  </li>`;
}

function drawList() {
  const all = filtered(), pages = Math.max(1, Math.ceil(all.length / PER));
  if (S.page > pages) S.page = pages;
  const part = all.slice((S.page - 1) * PER, S.page * PER);
  $('#count').textContent = db.ads().length ? all.length + ' نتيجة' : '';
  $('#list').innerHTML = part.length ? part.map(card).join('')
    : db.ads().length ? '<li class="empty">لا يوجد شيء مطابق لبحثك. جرّب كلمة أقصر أو احذف التصفية.</li>'
    : '<li class="empty">لا توجد إعلانات بعد.<br><a class="lnk" href="#add">كن أول من ينشر إعلاناً</a></li>';
  $('#pager').innerHTML = pages > 1 ? `
    <button data-act="page" data-p="${S.page - 1}" ${S.page === 1 ? 'disabled' : ''}>السابق</button>
    <span>${S.page} / ${pages}</span>
    <button data-act="page" data-p="${S.page + 1}" ${S.page === pages ? 'disabled' : ''}>التالي</button>` : '';
}

const views = {
  home() {
    setTitle('UniMarket');
    const av = db.ads().filter(a => a.status === 'available').length;
    const dn = db.reqs().filter(r => r.status === 'done').length;
    $('#hero').innerHTML = `
      <section class="hero"><div class="inner">
        <h2>سوق الطلاب لاستعارة وتبادل الكتب والسلايدات</h2>
        <p>استعر أو بادل كتبك وسلايداتك مع زملائك في الجامعة، بدون أي شراء.</p>
        <input type="search" id="q" name="search-q" autocomplete="off" enterkeyhint="search" value="${esc(S.q)}" placeholder="اسم الكتاب أو الدكتور أو التخصص">
      </div></section>`;
    view.innerHTML = `
      <div class="strip"><span><b>${av}</b> إعلان متاح</span><span><b>${dn}</b> طلب مكتمل</span></div>
      <div class="chips" id="chips">${['', ...CATS].map(t => `<button data-act="cat" data-t="${t}" class="${t === S.cat ? 'on' : ''}">${t || 'الكل'}</button>`).join('')}</div>
      <div class="filters">
        <select id="fo" aria-label="نوع العرض"><option value="">كل العروض</option>${OFFERS.map(o => `<option ${o === S.offer ? 'selected' : ''}>${o}</option>`).join('')}</select>
        <select id="fa" aria-label="التوفر"><option value="av" ${S.av === 'av' ? 'selected' : ''}>المتاح فقط</option><option value="all" ${S.av === 'all' ? 'selected' : ''}>الكل مع غير المتاح</option></select>
        <select id="fs" aria-label="الترتيب">
          <option value="rel" ${S.sort === 'rel' ? 'selected' : ''}>الأكثر تطابقاً</option>
          <option value="new" ${S.sort === 'new' ? 'selected' : ''}>الأحدث</option>
        </select>
      </div>
      <p class="count" id="count"></p><ul class="list" id="list"></ul><div class="pager" id="pager"></div>`;
    $('#q').oninput = e => { S.q = e.target.value; S.page = 1; drawList(); };
    $('#fo').onchange = e => { S.offer = e.target.value; S.page = 1; drawList(); };
    $('#fs').onchange = e => { S.sort = e.target.value; S.page = 1; drawList(); };
    $('#fa').onchange = e => { S.av = e.target.value; S.page = 1; drawList(); };
    drawList();
  },

  item(id) {
    setTitle('تفاصيل الإعلان');
    const a = db.ads().find(x => x.id === Number(id)), u = db.user();
    if (!a) { view.innerHTML = '<p class="empty">هذا الإعلان غير موجود أو تم حذفه.</p>'; return; }
    const mine = u && a.ownerId === u.uid, f = u && (db.favs()[u.uid] || []).includes(a.id);
    const row = (k, v) => v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : '';
    let acts = '';
    if (mine) acts = `<a class="btn" href="#add/${a.id}">تعديل</a>
      ${a.status === 'hidden' ? '' : `<button class="btn" data-act="state" data-id="${a.id}">${a.status === 'available' ? 'تم التسليم' : 'إعادته متاحاً'}</button>`}
      <button class="btn ghost" data-act="del" data-id="${a.id}">حذف</button>`;
    else acts = reqUI(a, u, true) + `<button class="btn" data-act="fav" data-id="${a.id}">${f ? '♥ في المفضلة' : '♡ أضف للمفضلة'}</button>`;
    if (isStaff(u) && !mine) acts += `<button class="btn ghost" data-act="${a.status === 'hidden' ? 'show' : 'hide'}" data-id="${a.id}">${a.status === 'hidden' ? 'إظهار الإعلان' : 'إخفاء الإعلان'}</button>`;
    if (u && u.role === 'admin' && !mine) acts += `<button class="btn ghost" data-act="del" data-id="${a.id}">حذف الإعلان</button>`;

    view.innerHTML = `
      <div class="detail">
        <div class="avail-bar ${a.status}"><b>${availLabel(a)}</b><span>${availHint(a)}</span></div>
        <span class="tag ${a.offer === 'تبادل' ? 'sale' : 'ok'}">${esc(a.offer)}</span>
        <h2>${esc(a.title)}</h2>
        <table class="facts">
          ${row('الحالة', a.cond)}${row('التصنيف', a.cat)}${row('التخصص', a.major)}${row('الدكتور', a.doctor)}${a.offer === 'تبادل' ? row('يريد بالمقابل', a.want) : row('مدة الاستعارة', a.period)}${row('مكان التسليم', a.place)}${row('الجامعة', a.uni)}
          ${row('صاحب الإعلان', nameOf(a.ownerId))}${row('الوصف', a.desc)}
        </table>
        <div class="acts">${acts}</div>
        ${u && !mine ? `<details class="rep"><summary>الإبلاغ عن الإعلان</summary>
          <form id="rf"><select name="reason">${REASONS.map(r => `<option>${r}</option>`).join('')}</select>
          <button class="btn" type="submit">إرسال البلاغ</button></form></details>` : ''}
      </div>`;
    const rf = $('#rf');
    if (rf) rf.onsubmit = e => {
      e.preventDefault();
      const l = db.reps(); l.unshift({ id: Date.now(), adId: a.id, by: u.uid, reason: new FormData(rf).get('reason'), status: 'open' });
      db.setReps(l);
      STAFF.filter(x => x.role === 'moderator').forEach(x => push(x.uid, `بلاغ جديد على "${a.title}"`));
      toast('وصل البلاغ إلى المشرفين'); rf.closest('details').open = false;
    };
  },

  add(id) {
    const u = db.user();
    setTitle(id ? 'تعديل الإعلان' : 'إعلان جديد');
    if (needLogin()) return;
    const old = id ? db.ads().find(x => x.id === Number(id) && x.ownerId === u.uid) : null;
    if (id && !old) { view.innerHTML = '<p class="empty">لا يمكنك تعديل هذا الإعلان.</p>'; return; }
    const a = old || { offer: 'استعارة', cat: 'كتاب', cond: 'جيد', major: myPrefs().major || MAJORS[0], uni: myPrefs().uni || '' };
    const opt = (list, cur) => list.map(x => `<option ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
    const conds = c => c === 'سلايدات' ? FORMS : CONDS;
    view.innerHTML = `
      <form class="form" id="f" novalidate>
        <label>عنوان الإعلان<input name="title" autocomplete="off" maxlength="90" value="${esc(a.title)}" placeholder="مثال: هياكل البيانات - الطبعة الرابعة"></label>
        <div class="two">
          <label>التصنيف<select name="cat" id="cat">${opt(CATS, a.cat)}</select></label>
          <label>نوع العملية<select name="offer" id="offer">${opt(OFFERS, a.offer)}</select></label>
        </div>
        <div class="two">
          <label>حالة النسخة<select name="cond" id="cond">${opt(conds(a.cat), a.cond)}</select></label>
          <label>التخصص<select name="major">${opt(MAJORS, a.major)}</select></label>
        </div>
        <label>اسم الدكتور<input name="doctor" autocomplete="off" maxlength="60" value="${esc(a.doctor)}" placeholder="مثال: د. أحمد خالد"></label>
        <label id="wantRow">ماذا تريد بالمقابل؟<input name="want" autocomplete="off" maxlength="100" value="${esc(a.want)}" placeholder="مثال: كتاب قواعد البيانات أو سلايدات مادة الشبكات"></label>
        <label id="periodRow">مدة الاستعارة<select name="period">${opt(PERIODS, a.period || PERIODS[0])}</select></label>
        <label>مكان التسليم المناسب<input name="place" autocomplete="off" maxlength="60" value="${esc(a.place)}" placeholder="مثال: أمام مكتبة الكلية"></label>
        <label>الجامعة<input name="uni" autocomplete="off" maxlength="50" value="${esc(a.uni)}"></label>
        <label>الوصف<textarea name="desc" rows="3" maxlength="200" placeholder="الطبعة أو السنة، ما فيه من تظليل، مكان التسليم المناسب...">${esc(a.desc)}</textarea></label>
        <p class="err" id="err"></p>
        <button class="btn solid" type="submit">${old ? 'حفظ التعديلات' : 'نشر الإعلان'}</button>
      </form>`;
    $('#cat').onchange = e => { const l = conds(e.target.value), c = $('#cond').value; $('#cond').innerHTML = opt(l, l.includes(c) ? c : l[0]); };
    const showOffer = () => { const x = $('#offer').value === 'تبادل'; $('#wantRow').hidden = !x; $('#periodRow').hidden = x; };
    $('#offer').onchange = showOffer; showOffer();
    $('#f').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      let err = '';
      if (d.title.trim().length < 3) err = 'عنوان الإعلان قصير جداً';
      else if (d.doctor.trim().length < 3) err = 'اكتب اسم الدكتور';
      else if (d.offer === 'تبادل' && d.want.trim().length < 3) err = 'اكتب ما تريده بالمقابل';
      if (err) { $('#err').textContent = err; return; }
      const rec = { ...a, title: d.title.trim(), cat: d.cat, offer: d.offer, cond: d.cond, major: d.major, doctor: d.doctor.trim(), want: d.offer === 'تبادل' ? d.want.trim() : '', period: d.offer === 'استعارة' ? d.period : '', place: d.place.trim(), uni: d.uni.trim(), desc: d.desc.trim() };
      delete rec.price; delete rec.isbn;
      const l = db.ads();
      if (old) l[l.findIndex(x => x.id === old.id)] = rec;
      else l.unshift({ ...rec, id: Date.now(), ownerId: u.uid, status: 'available', date: new Date().toLocaleDateString('ar-EG') });
      db.setAds(l); toast(old ? 'تم حفظ التعديلات' : 'تم نشر الإعلان'); location.hash = old ? 'item/' + old.id : 'home';
    };
  },

  reqs() {
    setTitle('طلباتي');
    const u = db.user();
    if (!u) { view.innerHTML = '<p class="empty">سجّل الدخول لتتابع طلباتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'; return; }
    const ads = db.ads(), all = db.reqs().map(r => ({ r, a: ads.find(x => x.id === r.adId) })).filter(x => x.a);
    const got = all.filter(x => x.a.ownerId === u.uid).sort((x, y) => (y.r.status === 'pending') - (x.r.status === 'pending') || y.r.id - x.r.id);
    const sent = all.filter(x => x.r.by === u.uid).sort((x, y) => y.r.id - x.r.id);
    const np = got.filter(x => x.r.status === 'pending').length;
    const empty = t => `<li class="empty">${t}</li>`;
    const hint = { pending: 'بانتظار رد صاحب الإعلان', accepted: 'تم قبول طلبك، تواصل مع صاحب الإعلان للتسليم', rejected: 'لم يتم قبول طلبك', done: 'تم التسليم', returned: 'انتهى هذا الطلب' };
    const gotBtns = (r, a) => r.status === 'pending'
      ? `<button class="btn solid-s" data-act="accept" data-rid="${r.id}">قبول</button><button class="btn ghost" data-act="reject" data-rid="${r.id}">رفض</button>`
      : r.status === 'accepted'
        ? `<button class="btn solid-s" data-act="done" data-rid="${r.id}">تم التسليم</button><button class="btn ghost" data-act="state" data-id="${a.id}">إلغاء الحجز</button>`
        : r.status === 'done' ? `<button class="btn ghost" data-act="state" data-id="${a.id}">${a.offer === 'استعارة' ? 'تم الإرجاع' : 'إعادته متاحاً'}</button>` : '';
    view.innerHTML = `
      <h3 class="sec">طلبات وصلتني${np ? ` (${np} جديد)` : ''}</h3>
      <ul class="list">${got.length ? got.map(({ r, a }) => `<li class="row ad">
        <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
          <p class="note">${esc(nameOf(r.by))} - طلب ${VERB[a.offer]} - ${esc(r.date)}</p>
          ${r.msg ? `<p class="note">يعرض بالمقابل: ${esc(r.msg)}</p>` : ''}
          <p><span class="pill ${r.status}">${RSTATUS[r.status]}</span></p></div>
        <div class="side">${gotBtns(r, a)}</div></li>`).join('')
        : empty('لا توجد طلبات واردة')}</ul>
      <h3 class="sec">طلبات أرسلتها</h3>
      <ul class="list">${sent.length ? sent.map(({ r, a }) => `<li class="row ad">
        <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
          <p class="note">من ${esc(nameOf(a.ownerId))} - ${esc(r.date)}</p>
          ${r.msg ? `<p class="note">عرضك بالمقابل: ${esc(r.msg)}</p>` : ''}
          <p><span class="pill ${r.status}">${RSTATUS[r.status]}</span> <span class="note">${hint[r.status]}</span></p></div>
        <div class="side">${r.status === 'pending' || r.status === 'accepted' ? '<button class="btn ghost" data-act="cancel" data-rid="' + r.id + '">إلغاء الطلب</button>' : r.status === 'rejected' || r.status === 'returned' ? '<button class="btn ghost" data-act="cancel" data-rid="' + r.id + '">إزالة</button>' : ''}</div></li>`).join('')
        : empty('لم ترسل طلباً بعد. <a class="lnk" href="#home">تصفح الإعلانات</a>')}</ul>`;
  },

  favs() {
    setTitle('المفضلة');
    const u = db.user();
    if (needLogin()) return;
    const ids = db.favs()[u.uid] || [], l = db.ads().filter(a => ids.includes(a.id) && a.status !== 'hidden');
    view.innerHTML = `<ul class="list fav">${l.length ? l.map(card).join('') : '<li class="empty">لم تحفظ أي إعلان بعد.</li>'}</ul>`;
  },

  notes() {
    setTitle('الإشعارات');
    const u = db.user();
    if (!u) { view.innerHTML = '<p class="empty">سجّل الدخول لترى إشعاراتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'; return; }
    const all = db.notes(), mine = all.filter(n => n.to === u.uid);
    view.innerHTML = `<ul class="list fav">${mine.length ? mine.map(n => `<li class="row note-row ${n.read ? '' : 'unread'}">
      ${n.link ? '<a class="info" href="#' + n.link + '">' : '<div class="info">'}<p>${esc(n.text)}</p><p class="note">${esc(n.date)}</p>${n.link ? '</a>' : '</div>'}</li>`).join('') : '<li class="empty">لا توجد إشعارات.</li>'}</ul>`;
    all.forEach(n => { if (n.to === u.uid) n.read = true; });
    db.setNotes(all); badge();
  },

  me() {
    const u = db.user();
    setTitle('حسابي');
    if (!u) {
      setTitle('تسجيل الدخول');
      view.innerHTML = `<p class="intro-box">اختر طريقة الدخول المناسبة لك</p>
        <div class="roles">${Object.entries(LOGIN).map(([k, v]) => `<a class="role" href="#login/${k}"><b>${v.title}</b><span>${v.hint}</span></a>`).join('')}</div>`;
      return;
    }
    const mine = db.ads().filter(a => a.ownerId === u.uid);
    view.innerHTML = `
      <div class="profile">
        <div class="avatar">${esc(u.name.charAt(0))}</div>
        <h2>${esc(u.name)}</h2>
        <p class="note">${ROLE[u.role]} - ${esc(u.uid)}</p>
        <div class="acts">
          <a class="btn" href="#favs">المفضلة</a>
          <a class="btn" href="#settings">الإعدادات</a>
          ${isStaff(u) ? '<a class="btn solid-s" href="#admin">لوحة الإدارة</a>' : ''}
          <button class="btn ghost" data-act="logout">خروج</button>
        </div>
      </div>
      <h3 class="sec">إعلاناتي (${mine.length})</h3>
      <ul class="list">${mine.length ? mine.map(card).join('') : '<li class="empty">لم تنشر شيئاً بعد.</li>'}</ul>`;
  },

  login(arg) {
    const role = LOGIN[arg] ? arg : 'student', c = LOGIN[role], staff = role !== 'student';
    setTitle(c.title);
    const cur = db.user();
    if (cur) { location.hash = cur.role === 'student' ? 'home' : 'admin'; return; }
    let up = false;
    view.innerHTML = `
      ${staff ? '' : '<div class="chips" id="mode"><button class="on" data-up="0">دخول</button><button data-up="1">حساب جديد</button></div>'}
      <form class="form" id="f" novalidate>
        <p class="note">${c.hint}</p>
        <label id="nameRow" hidden>الاسم<input name="name" autocomplete="off" maxlength="30" placeholder="اسمك كما يظهر للطلاب"></label>
        ${staff
          ? '<label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="off" inputmode="email"></label>'
          : '<label>الرقم الجامعي<input name="uid" autocomplete="off" inputmode="numeric" dir="ltr" maxlength="10"></label>'}
        <label>كلمة المرور<input name="pass" type="password" autocomplete="current-password"></label>
        <p class="err" id="err"></p>
        <button class="btn solid" type="submit" id="send">دخول</button>
      </form>
      <p class="count"><a class="lnk" href="#me">تغيير طريقة الدخول</a></p>`;
    if (!staff) $('#mode').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      up = b.dataset.up === '1';
      document.querySelectorAll('#mode button').forEach(x => x.classList.toggle('on', x === b));
      $('#nameRow').hidden = !up;
      $('#send').textContent = up ? 'إنشاء الحساب' : 'دخول';
      $('#err').textContent = '';
    };
    $('#f').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)), users = allUsers();
      let found = null, err = '';
      if (staff) {
        const email = (d.email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) err = 'اكتب بريداً إلكترونياً صحيحاً';
        else {
          found = users.find(x => x.role === role && x.email === email && x.pass === d.pass);
          if (!found) err = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
        }
      } else {
        const uid = (d.uid || '').trim();
        if (up) {
          if ((d.name || '').trim().length < 2) err = 'اكتب اسمك';
          else if (!/^\d{6,10}$/.test(uid)) err = 'الرقم الجامعي من 6 إلى 10 أرقام';
          else if ((d.pass || '').length < 6) err = 'كلمة المرور 6 أحرف على الأقل';
          else if (users.some(x => x.uid === uid)) err = 'هذا الرقم الجامعي مسجل من قبل';
          else {
            found = { uid, pass: d.pass, name: d.name.trim(), role: 'student' };
            const l = load(KEY.users, []); l.push(found); save(KEY.users, l);
          }
        } else {
          found = users.find(x => x.role === 'student' && x.uid === uid && x.pass === d.pass);
          if (!found) err = 'الرقم الجامعي أو كلمة المرور غير صحيحة';
        }
      }
      if (err) { $('#err').textContent = err; return; }
      save(KEY.user, found.uid);
      S.tab = '';
      location.hash = found.role === 'student' ? 'home' : 'admin';
      route();
    };
  },

  settings() {
    setTitle('الإعدادات');
    const u = db.user(), p = myPrefs(), nt = p.notify || CATS;
    view.innerHTML = `
      <h3 class="sec">لون التطبيق</h3>
      <div class="panel-box">${swatches()}</div>
      ${u ? `<h3 class="sec">تفضيلاتي</h3>
      <form class="form" id="pf">
        <label>تخصصي المفضل<select name="major"><option value="">بدون</option>${MAJORS.map(m => `<option ${m === p.major ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <label>جامعتي أو منطقتي المفضلة<input name="uni" autocomplete="off" maxlength="50" value="${esc(p.uni)}"></label>
        <fieldset><legend>أريد إشعارات عن</legend>${CATS.map(c => `<label class="chk"><input type="checkbox" name="notify" value="${c}" ${nt.includes(c) ? 'checked' : ''}>${c}</label>`).join('')}</fieldset>
        <button class="btn solid" type="submit">حفظ التفضيلات</button>
      </form>` : '<p class="empty">سجّل الدخول لضبط تخصصك وإشعاراتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'}`;
    if (!u) return;
    $('#pf').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target), all = db.prefs();
      all[u.uid] = { major: fd.get('major'), uni: fd.get('uni').trim(), notify: fd.getAll('notify') };
      save(KEY.prefs, all); toast('تم حفظ التفضيلات');
    };
  },

  contact(arg) {
    const to = arg === 'admin' ? 'admin' : 'mod', c = CONTACT[to];
    setTitle(c.title);
    if (needLogin()) return;
    const u = db.user(), sent = db.msgs().filter(m => m.from === u.uid && m.to === to);
    view.innerHTML = `
      <p class="intro-box">${c.hint}</p>
      <form class="form" id="cf" novalidate>
        <label>نوع الرسالة<select name="kind">${c.kinds.map(k => `<option>${k}</option>`).join('')}</select></label>
        ${to === 'mod' ? '<label>الإعلان أو المستخدم المقصود (اختياري)<input name="ref" autocomplete="off" maxlength="80"></label>' : ''}
        <label>الرسالة<textarea name="text" rows="4" maxlength="400"></textarea></label>
        <p class="err" id="err"></p>
        <button class="btn solid" type="submit">إرسال</button>
      </form>
      <h3 class="sec">رسائلي السابقة</h3>
      <ul class="list">${sent.length ? sent.map(m => `<li class="row note-row">
        <div class="info"><p class="meta">${esc(m.kind)} - ${m.status === 'open' ? 'قيد المراجعة' : 'تمت المعالجة'}</p>
        <p>${esc(m.text)}</p><p class="note">${esc(m.date)}</p></div></li>`).join('') : '<li class="empty">لا توجد رسائل سابقة</li>'}</ul>`;
    $('#cf').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      if (d.text.trim().length < 10) { $('#err').textContent = 'اشرح الموضوع في 10 أحرف على الأقل'; return; }
      const l = db.msgs();
      l.unshift({ id: Date.now(), to, from: u.uid, kind: d.kind, ref: (d.ref || '').trim(), text: d.text.trim(), date: new Date().toLocaleDateString('ar-EG'), status: 'open' });
      db.setMsgs(l);
      STAFF.filter(x => x.role === (to === 'mod' ? 'moderator' : 'admin')).forEach(x => push(x.uid, `رسالة جديدة (${d.kind}) من ${u.name}`));
      toast('تم إرسال رسالتك'); route();
    };
  },

  admin() {
    setTitle('لوحة الإدارة');
    const u = db.user();
    if (!isStaff(u)) { view.innerHTML = '<p class="empty">هذه الصفحة للمشرفين والمدير فقط.</p>'; return; }
    const open = db.msgs().filter(m => m.status === 'open' && (u.role === 'admin' || m.to === 'mod')).length;
    const msgs = ['msgs', 'الرسائل' + (open ? ` (${open})` : '')];
    const tabs = u.role === 'admin'
      ? [['dash', 'الإحصائيات'], ['ads', 'الإعلانات'], ['reps', 'البلاغات'], msgs, ['users', 'المستخدمون'], ['imp', 'استيراد']]
      : [['ads', 'الإعلانات'], ['reps', 'البلاغات'], msgs];
    if (!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
    view.innerHTML = `<div class="chips">${tabs.map(([k, n]) => `<button data-act="tab" data-t="${k}" class="${k === S.tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="panel"></div>`;
    panels[S.tab]();
  }
};

function swatches() {
  const cur = document.documentElement.dataset.theme || 'olive';
  return `<div class="swatches">${Object.entries(THEMES).map(([k, [n, c]]) =>
    `<button class="sw ${k === cur ? 'on' : ''}" data-act="theme" data-t="${k}" aria-pressed="${k === cur}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>`;
}

function applyTheme(t) {
  if (!THEMES[t]) t = 'olive';
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').content = THEMES[t][1];
  save(KEY.theme, t);
}

function meter(title, pairs) {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  return `<div class="stat wide"><h4>${title}</h4>${pairs.length ? pairs.map(([k, n]) =>
    `<div class="meter"><span>${esc(k)}</span><i style="width:${n / max * 100}%"></i><b>${n}</b></div>`).join('') : '<p class="note">لا توجد بيانات</p>'}</div>`;
}
const count = (list, f) => Object.entries(list.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);

let pending = null;
const panels = {
  msgs() {
    const u = db.user(), l = db.msgs().filter(m => u.role === 'admin' || m.to === 'mod');
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(m => `<li class="row ad">
      <div class="info"><h2>${esc(m.kind)}</h2>
        <p class="meta">${m.to === 'mod' ? 'للمشرف' : 'مشكلة تقنية'} - من ${esc(nameOf(m.from))} - ${esc(m.date)}</p>
        ${m.ref ? `<p class="note">المقصود: ${esc(m.ref)}</p>` : ''}<p>${esc(m.text)}</p></div>
      <div class="side">${m.status === 'open' ? `<button class="btn solid-s" data-act="closemsg" data-id="${m.id}">تمت المعالجة</button>` : '<span class="tag ok">تمت المعالجة</span>'}</div></li>`).join('')
      : '<li class="empty">لا توجد رسائل</li>'}</ul>`;
  },

  dash() {
    const ads = db.ads(), rq = db.reqs();
    $('#panel').innerHTML = `
      <div class="stats">
        <div class="stat"><b>${allUsers().length}</b>مستخدمون</div>
        <div class="stat"><b>${ads.length}</b>إعلانات منشورة</div>
        <div class="stat"><b>${ads.filter(a => a.status === 'available').length}</b>إعلانات متاحة</div>
        <div class="stat"><b>${rq.filter(r => r.status === 'done').length}</b>طلبات مكتملة</div>
        <div class="stat"><b>${rq.filter(r => r.status === 'pending').length}</b>طلبات معلقة</div>
        <div class="stat"><b>${db.reps().filter(r => r.status === 'open').length}</b>بلاغات مفتوحة</div>
      </div>
      ${meter('الإعلانات حسب التصنيف', count(ads, a => a.cat))}
      ${meter('الإعلانات حسب نوع العملية', count(ads, a => a.offer))}
      ${meter('أكثر التخصصات استخداماً', count(ads, a => a.major).slice(0, 5))}`;
  },

  ads() {
    const l = db.ads();
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(a => `<li class="row ad">
      <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
        <p class="note">${esc(nameOf(a.ownerId))} - ${availLabel(a)}</p></div>
      <div class="side">
        <button class="btn ghost" data-act="${a.status === 'hidden' ? 'show' : 'hide'}" data-id="${a.id}">${a.status === 'hidden' ? 'إظهار' : 'إخفاء'}</button>
        ${db.user().role === 'admin' ? `<button class="btn ghost" data-act="del" data-id="${a.id}">حذف</button>` : ''}</div></li>`).join('')
      : '<li class="empty">لا توجد إعلانات</li>'}</ul>`;
  },

  reps() {
    const ads = db.ads(), l = db.reps().filter(r => r.status === 'open');
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(r => {
      const a = ads.find(x => x.id === r.adId);
      return `<li class="row ad"><div class="info"><h2>${a ? `<a href="#item/${a.id}">${esc(a.title)}</a>` : 'إعلان محذوف'}</h2>
        <p class="note">السبب: ${esc(r.reason)} - من ${esc(nameOf(r.by))}</p></div>
        <div class="side">${a ? `<button class="btn solid-s" data-act="hiderep" data-rid="${r.id}">إخفاء الإعلان</button>` : ''}
        <button class="btn ghost" data-act="closerep" data-rid="${r.id}">تجاهل</button></div></li>`;
    }).join('') : '<li class="empty">لا توجد بلاغات مفتوحة</li>'}</ul>`;
  },

  users() {
    const ads = db.ads();
    $('#panel').innerHTML = `<ul class="list">${allUsers().map(x => `<li class="row ad">
      <div class="info"><h2>${esc(x.name)}</h2><p class="note" dir="ltr">${x.uid}</p></div>
      <div class="side"><span class="tag ok">${ROLE[x.role]}</span><span class="note">${ads.filter(a => a.ownerId === x.uid).length} إعلان</span></div></li>`).join('')}</ul>
      <p class="count">تغيير الأدوار يتم من الخادم بعد ربط قاعدة البيانات.</p>`;
  },

  imp() {
    pending = null;
    $('#panel').innerHTML = `
      <form class="form" id="imf">
        <p class="note">ملف CSV بالأعمدة: اسم الكتاب، اسم الدكتور. السطر الأول يمكن أن يكون عناوين الأعمدة.</p>
        <input type="file" id="file" accept=".csv,text/csv">
        <textarea id="csv" rows="5" placeholder="هياكل البيانات,د. أحمد خالد&#10;برمجة جافا,د. سعاد علي"></textarea>
        <button class="btn solid" type="submit">فحص البيانات</button>
      </form><div id="sum"></div>`;
    $('#file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => $('#csv').value = t); };
    $('#imf').onsubmit = e => {
      e.preventDefault();
      pending = parseCsv($('#csv').value);
      const { ok, bad } = pending;
      $('#sum').innerHTML = `<div class="detail"><h2>ملخص الفحص</h2>
        <p class="note">صالح للاستيراد: <b>${ok.length}</b> - مرفوض: <b>${bad.length}</b></p>
        ${bad.length ? `<ul class="errs">${bad.map(b => `<li>سطر ${b.line}: ${esc(b.err)} <span>(${esc(b.text)})</span></li>`).join('')}</ul>` : ''}
        ${ok.length ? `<button class="btn solid" data-act="doimport">تأكيد استيراد ${ok.length} كتاب</button>` : ''}</div>`;
    };
  }
};

function parseCsv(txt) {
  const rows = txt.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (rows.length && /^(اسم الكتاب|الكتاب|العنوان|title|book)/i.test(rows[0].split(/[,;\t]/)[0].trim())) rows.shift();
  const key = (t, d) => (t + '|' + d).toLowerCase();
  const seen = new Set(db.ads().map(a => key(a.title, a.doctor || ''))), ok = [], bad = [];
  rows.forEach((line, n) => {
    const [t, d] = line.split(/[,;\t]/).map(x => (x || '').trim());
    let err = '';
    if (!t) err = 'اسم الكتاب ناقص';
    else if (!d) err = 'اسم الدكتور ناقص';
    else if (seen.has(key(t, d))) err = 'كتاب مكرر';
    if (err) bad.push({ line: n + 1, text: line, err }); else { seen.add(key(t, d)); ok.push({ title: t, doctor: d }); }
  });
  return { ok, bad };
}

function setAd(id, fn) { const l = db.ads(), a = l.find(x => x.id === id); if (a) { fn(a); db.setAds(l); } }
function setReq(rid, fn) { const l = db.reqs(), r = l.find(x => x.id === rid); if (r) { fn(r, db.ads().find(a => a.id === r.adId)); db.setReqs(l); } }

function refresh() { route(true); }

function closeModal() { const m = $('.modal'); if (m) m.remove(); }

function askExchange(a) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<form class="modal-box" novalidate><h3>اقتراح تبادل</h3>
    <p class="note">${esc(a.title)}${a.doctor ? ' - ' + esc(a.doctor) : ''}</p>
    ${a.want ? `<p class="want">صاحب الإعلان يريد: <b>${esc(a.want)}</b></p>` : ''}
    <label>ماذا تعرض بالمقابل؟<textarea name="msg" rows="3" maxlength="150" placeholder="اكتب اسم الكتاب أو السلايدات التي ستقدمها، واسم الدكتور"></textarea></label>
    <p class="err"></p>
    <div class="modal-acts"><button class="btn solid-s" type="submit">إرسال الاقتراح</button><button class="btn ghost" type="button" data-close>إلغاء</button></div></form>`;
  document.body.appendChild(m);
  const f = m.firstChild;
  f.msg.focus();
  m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
  f.onsubmit = e => {
    e.preventDefault();
    const t = f.msg.value.trim();
    if (t.length < 3) { f.querySelector('.err').textContent = 'اكتب ما تعرضه بالمقابل'; return; }
    closeModal(); sendReq(a, t);
  };
}

function sendReq(a, msg) {
  const u = db.user(), l = db.reqs(), r = { id: Date.now(), adId: a.id, by: u.uid, status: 'pending', msg, date: new Date().toLocaleDateString('ar-EG') };
  l.unshift(r); db.setReqs(l);
  const want = db.prefs()[a.ownerId];
  const nid = !want || !want.notify || want.notify.includes(a.cat)
    ? push(a.ownerId, `${u.name} أرسل طلب ${VERB[a.offer]} على "${a.title}"${msg ? ' ويعرض: ' + msg : ''}`, 'reqs') : null;
  refresh();
  toast(`تم إرسال طلبك إلى ${nameOf(a.ownerId)}، وسيصلك إشعار عند الرد`, false, {
    label: 'تراجع',
    fn: () => {
      db.setReqs(db.reqs().filter(x => x.id !== r.id));
      if (nid) db.setNotes(db.notes().filter(x => x.id !== nid));
      refresh(); toast('تم التراجع عن الطلب');
    }
  });
}

function reopen(adId) {
  const ad = db.ads().find(x => x.id === adId), l = db.reqs();
  l.filter(r => r.adId === adId && (r.status === 'accepted' || r.status === 'done')).forEach(r => { r.status = 'returned'; push(r.by, `تم إغلاق طلبك على "${ad.title}"`, 'reqs'); });
  db.setReqs(l); setAd(adId, a => a.status = 'available');
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = Number(b.dataset.id), rid = Number(b.dataset.rid), u = db.user();

  switch (b.dataset.act) {
    case 'cat': S.cat = b.dataset.t; S.page = 1;
      document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x === b)); drawList(); break;
    case 'page': S.page = Number(b.dataset.p); drawList(); break;
    case 'tab': S.tab = b.dataset.t; route(); break;
    case 'logout': localStorage.removeItem(KEY.user); location.hash = 'home'; route(); break;
    case 'theme':
      applyTheme(b.dataset.t);
      document.querySelectorAll('.swatches').forEach(x => x.outerHTML = swatches()); break;
    case 'closemsg': {
      const l = db.msgs(), m = l.find(x => x.id === id);
      if (m) { m.status = 'closed'; db.setMsgs(l); push(m.from, `تمت معالجة رسالتك (${m.kind})`); }
      route(); break;
    }

    case 'fav': {
      if (needLogin()) return;
      const all = db.favs(), l = all[u.uid] || [];
      all[u.uid] = l.includes(id) ? l.filter(x => x !== id) : [...l, id];
      save(KEY.favs, all);
      ($('#list') && !$('#list').classList.contains('fav')) ? drawList() : route(); break;
    }

    case 'req': {
      if (needLogin()) return;
      const a = db.ads().find(x => x.id === id);
      if (!a || a.status !== 'available') { toast('هذا الإعلان غير متاح حالياً', true); refresh(); break; }
      if (a.ownerId === u.uid) { toast('لا يمكنك طلب إعلانك', true); break; }
      if (activeReq(id, u.uid)) { toast('أرسلت طلباً لهذا الإعلان من قبل', true); break; }
      if (a.offer === 'تبادل') askExchange(a); else sendReq(a, '');
      break;
    }
    case 'accept': {
      const l = db.reqs(), r = l.find(x => x.id === rid), a = r && db.ads().find(x => x.id === r.adId);
      if (!r || !a) break;
      if (a.status !== 'available') { toast('الإعلان لم يعد متاحاً، لا يمكن قبول طلب جديد', true); break; }
      r.status = 'accepted';
      l.filter(x => x.adId === a.id && x.id !== r.id && x.status === 'pending').forEach(x => { x.status = 'rejected'; push(x.by, `عذراً، تم حجز "${a.title}" لطالب آخر`, 'reqs'); });
      db.setReqs(l); setAd(a.id, x => x.status = 'reserved');
      push(r.by, `تم قبول طلبك على "${a.title}"، تواصل مع ${u.name} للتسليم`, 'reqs');
      toast('تم قبول الطلب وحجز الإعلان لصاحبه'); refresh(); break;
    }
    case 'reject': setReq(rid, (r, a) => { r.status = 'rejected'; push(r.by, `تم رفض طلبك على "${a.title}"`, 'reqs'); });
      toast('تم رفض الطلب'); refresh(); break;
    case 'done': setReq(rid, (r, a) => { r.status = 'done'; push(r.by, `تم تسليم "${a.title}"`, 'reqs'); });
      setAd(db.reqs().find(r => r.id === rid).adId, a => a.status = 'done'); toast('تم تسجيل التسليم'); refresh(); break;
    case 'cancel': {
      const l = db.reqs(), r = l.find(x => x.id === rid);
      if (!r) break;
      const a = db.ads().find(x => x.id === r.adId);
      db.setReqs(l.filter(x => x.id !== rid));
      if (a && (r.status === 'pending' || r.status === 'accepted')) {
        if (r.status === 'accepted' && a.status === 'reserved') setAd(a.id, x => x.status = 'available');
        push(a.ownerId, `${u.name} ألغى طلبه على "${a.title}"`, 'reqs');
        toast('تم إلغاء الطلب');
      }
      refresh(); break;
    }
    case 'state': {
      const a = db.ads().find(x => x.id === id);
      if (!a || a.status === 'hidden') break;
      if (a.status === 'available') { setAd(id, x => x.status = 'done'); toast('تم تحديد الإعلان كغير متاح'); }
      else { reopen(id); toast('الإعلان متاح الآن للطلبات'); }
      refresh(); break;
    }
    case 'hide': setAd(id, a => a.status = 'hidden'); route(); break;
    case 'show': setAd(id, a => a.status = 'available'); route(); break;
    case 'del': if (confirm('هل تريد حذف هذا الإعلان؟')) {
      db.setAds(db.ads().filter(a => a.id !== id)); db.setReqs(db.reqs().filter(r => r.adId !== id));
      toast('تم حذف الإعلان'); location.hash = isStaff(u) && u.role === 'admin' && location.hash.startsWith('#admin') ? 'admin' : 'home'; route();
    } break;

    case 'hiderep': case 'closerep': {
      const l = db.reps(), r = l.find(x => x.id === rid);
      if (b.dataset.act === 'hiderep') setAd(r.adId, a => a.status = 'hidden');
      r.status = 'closed'; db.setReps(l); route(); break;
    }

    case 'doimport': {
      if (!pending || !pending.ok.length) return;
      const l = db.ads(), t = Date.now();
      pending.ok.forEach((x, i) => l.unshift({ id: t + i, title: x.title, doctor: x.doctor, cat: 'كتاب', offer: 'استعارة', cond: 'جيد', major: 'أخرى',
        uni: '', desc: '', ownerId: u.uid, status: 'available', date: new Date().toLocaleDateString('ar-EG') }));
      db.setAds(l);
      $('#sum').innerHTML = `<div class="detail"><h2>تم الاستيراد</h2><p class="note">نجح: <b>${pending.ok.length}</b> - فشل: <b>${pending.bad.length}</b></p></div>`;
      pending = null; break;
    }
  }
});

const drawer = $('#drawer'), scrim = $('#scrim'), menuBtn = $('#menu');

function drawDrawer() {
  const u = db.user();
  $('#dHead').innerHTML = u
    ? `<div class="avatar sm">${esc(u.name.charAt(0))}</div><div><b>${esc(u.name)}</b><span>${ROLE[u.role]}</span></div>`
    : '<div><b>زائر</b><span>غير مسجّل</span></div>';
  const links = [
    ['#home', 'الرئيسية', '', 'm-only'],
    ['#add', 'أضف إعلاناً', '', 'm-only'],
    ['#reqs', 'طلباتي', '', 'm-only'],
    ['#notes', 'الإشعارات', '', 'm-only'],
    ...(u ? [] : Object.entries(LOGIN).map(([k, v]) => ['#login/' + k, v.title, v.hint])),
    ['#settings', 'الإعدادات', ''],
    ['#contact/mod', 'تواصل مع المشرف', 'بلاغات وملاحظات على المحتوى'],
    ['#contact/admin', 'تواصل مع مدير النظام', 'المشاكل التقنية'],
    ...(u ? [['#favs', 'المفضلة', '']] : []),
    ...(isStaff(u) ? [['#admin', 'لوحة الإدارة', '']] : [])
  ];
  $('#dList').innerHTML = links.map(([h, t, n, c]) => `<a class="${c || ''}" href="${h}"><b>${t}</b>${n ? `<span>${n}</span>` : ''}</a>`).join('')
    + (u ? '<button data-act="logout">تسجيل الخروج</button>' : '');
  $('#dTheme').innerHTML = swatches();
}

function openMenu() {
  drawDrawer();
  drawer.classList.add('open'); scrim.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false'); menuBtn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('lock'); drawer.focus();
}

function closeMenu(restoreFocus) {
  if (!drawer.classList.contains('open')) return;
  drawer.classList.remove('open'); scrim.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true'); menuBtn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('lock');
  if (restoreFocus) menuBtn.focus();
}

menuBtn.onclick = () => drawer.classList.contains('open') ? closeMenu(true) : openMenu();
scrim.onclick = () => closeMenu(true);
drawer.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeMenu(true); } });

$('#back').onclick = () => history.length > 1 ? history.back() : (location.hash = 'home');

function drawAuth() {
  const u = db.user();
  $('#hAuth').innerHTML = u ? `<a class="h-user" href="#me">${esc(u.name)}</a>` : '<a class="h-login" href="#me">تسجيل الدخول</a>';
}

function badge() {
  const u = db.user(), n = u ? db.notes().filter(x => x.to === u.uid && !x.read).length : 0;
  $('#nb').textContent = n; $('#nb').hidden = !n;
  const ids = u ? db.ads().filter(a => a.ownerId === u.uid).map(a => a.id) : [], p = db.reqs().filter(r => r.status === 'pending' && ids.includes(r.adId)).length;
  $('#rb').textContent = p; $('#rb').hidden = !p;
}

function route(keep) {
  const [name, arg] = (location.hash.slice(1) || 'home').split('/');
  const fn = views[name] || views.home;
  const tab = { item: 'home', favs: 'me', admin: 'me', settings: 'me', contact: 'me', login: 'me' }[name] || (views[name] ? name : 'home');
  document.querySelectorAll('.main-nav a').forEach(a => a.classList.toggle('on', a.dataset.r === tab));
  $('#back').hidden = !(['item', 'favs', 'admin', 'settings', 'contact', 'login'].includes(name) || (name === 'add' && arg));
  closeMenu();
  $('#hero').innerHTML = '';
  $('#pageHead').hidden = !views[name] || name === 'home';
  fn(arg); badge(); drawAuth(); if (!keep) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => route());
applyTheme(load(KEY.theme, 'olive'));
route();

if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(l => l.forEach(x => x.unregister())).catch(() => {});
if (window.caches) caches.keys().then(l => l.forEach(k => caches.delete(k))).catch(() => {});
