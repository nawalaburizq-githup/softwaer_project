const KEY = { ads: 'mk5_ads', reqs: 'mk5_reqs', favs: 'mk5_favs', notes: 'mk5_notes', reps: 'mk5_reps', prefs: 'mk5_prefs', user: 'demo_user', users: 'demo_users', msgs: 'mk5_msgs', theme: 'mk5_theme' };
const CATS = ['كتاب', 'مرجع', 'أداة', 'جهاز'];
const OFFERS = ['بيع', 'استعارة', 'تبادل'];
const CONDS = ['جديد', 'جيد', 'مقبول'];
const MAJORS = ['تكنولوجيا المعلومات', 'الهندسة', 'العلوم', 'الاقتصاد والإدارة', 'التربية', 'أخرى'];
const REASONS = ['إعلان مخالف', 'معلومات غير صحيحة', 'إعلان مكرر', 'سبب آخر'];
const ROLE = { student: 'طالب', moderator: 'مشرف', admin: 'مدير النظام' };
const RSTATUS = { pending: 'بانتظار الرد', accepted: 'تم القبول', rejected: 'تم الرفض', done: 'تم التسليم' };
const VERB = { 'بيع': 'شراء', 'استعارة': 'استعارة', 'تبادل': 'تبادل' };
const PER = 5;
const THEMES = { olive: ['زيتي', '#4d5a2c'], orange: ['برتقالي', '#b85509'], gray: ['رمادي', '#55544f'] };
const LOGIN = {
  student: { title: 'تسجيل الدخول كطالب', hint: 'بالرقم الجامعي التجريبي' },
  moderator: { title: 'تسجيل الدخول كمشرف', hint: 'بالبريد الإلكتروني التجريبي' },
  admin: { title: 'تسجيل الدخول كمدير نظام', hint: 'بالبريد الإلكتروني التجريبي' }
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
  { uid: '900000001', email: 'mod@unimarket.edu', name: 'المشرف', role: 'moderator' },
  { uid: '900000002', email: 'admin@unimarket.edu', name: 'مدير النظام', role: 'admin' }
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

const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nameOf = uid => (allUsers().find(u => u.uid === uid) || { name: 'طالب' }).name;
const isStaff = u => u && u.role !== 'student';
const myPrefs = () => { const u = db.user(); return (u && db.prefs()[u.uid]) || {}; };
const setTitle = t => { $('#title').textContent = t; document.title = t === 'UniMarket' ? t : t + ' - UniMarket'; };
const priceText = a => a.offer === 'بيع' ? a.price + ' شيكل' : '';

function toast(text, bad) {
  let n = $('#notice');
  if (!n) { n = document.createElement('div'); n.id = 'notice'; document.body.appendChild(n); }
  n.textContent = text; n.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => n.className = '', 2600);
}

function push(to, text) {
  const l = db.notes(); l.unshift({ id: Date.now() + Math.random(), to, text, date: new Date().toLocaleDateString('ar-EG'), read: false });
  db.setNotes(l);
}

function needLogin() {
  if (db.user()) return false;
  toast('سجّل الدخول أولاً', true); location.hash = 'me'; return true;
}

const S = { q: '', cat: '', offer: '', sort: 'rel', page: 1, tab: '' };

function score(a) {
  const k = S.q.trim().toLowerCase(), p = myPrefs();
  let s = 0;
  if (k && a.title.toLowerCase().includes(k)) s += 4;
  if (k && (a.isbn || '').includes(k)) s += 3;
  if (p.major && a.major === p.major) s += 2;
  if (p.uni && a.uni && a.uni.includes(p.uni)) s += 1;
  if (S.offer && a.offer === S.offer) s += 1;
  return s;
}

function filtered() {
  const k = S.q.trim().toLowerCase();
  const r = db.ads().filter(a => a.status === 'available' && (!S.cat || a.cat === S.cat) && (!S.offer || a.offer === S.offer) &&
    (!k || [a.title, a.major, a.isbn || ''].some(x => x.toLowerCase().includes(k))));
  if (S.sort === 'low') r.sort((a, b) => (a.offer === 'بيع' ? a.price : 0) - (b.offer === 'بيع' ? b.price : 0));
  else if (S.sort === 'new') r.sort((a, b) => b.id - a.id);
  else r.sort((a, b) => score(b) - score(a) || b.id - a.id);
  return r;
}

function card(a) {
  const u = db.user(), f = u && (db.favs()[u.uid] || []).includes(a.id);
  return `<li class="row ad">
    <div class="info">
      <h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
      <p class="meta">${esc(a.cat)} - ${esc(a.cond)} - ${esc(a.major)}</p>
      <p class="note">${a.uni ? esc(a.uni) + ' - ' : ''}من ${esc(nameOf(a.ownerId))}</p>
    </div>
    <div class="side">
      <span class="tag ${a.offer === 'بيع' ? 'sale' : 'ok'}">${esc(a.offer)}</span>
      <b class="pr">${priceText(a)}</b>
      <button class="heart ${f ? 'on' : ''}" data-act="fav" data-id="${a.id}" aria-label="المفضلة">${f ? '♥' : '♡'}</button>
    </div>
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
        <h2>سوق الطلاب لتبادل المستلزمات الجامعية</h2>
        <p>بيع أو استعر أو بادل كتبك ومراجعك وأدواتك مع زملائك في الجامعة.</p>
        <input type="search" id="q" name="search-q" autocomplete="off" enterkeyhint="search" value="${esc(S.q)}" placeholder="اسم الكتاب أو ISBN أو التخصص">
      </div></section>`;
    view.innerHTML = `
      <div class="strip"><span><b>${av}</b> إعلان متاح</span><span><b>${dn}</b> طلب مكتمل</span></div>
      <div class="chips" id="chips">${['', ...CATS].map(t => `<button data-act="cat" data-t="${t}" class="${t === S.cat ? 'on' : ''}">${t || 'الكل'}</button>`).join('')}</div>
      <div class="filters">
        <select id="fo" aria-label="نوع العرض"><option value="">كل العروض</option>${OFFERS.map(o => `<option ${o === S.offer ? 'selected' : ''}>${o}</option>`).join('')}</select>
        <select id="fs" aria-label="الترتيب">
          <option value="rel" ${S.sort === 'rel' ? 'selected' : ''}>الأكثر تطابقاً</option>
          <option value="new" ${S.sort === 'new' ? 'selected' : ''}>الأحدث</option>
          <option value="low" ${S.sort === 'low' ? 'selected' : ''}>الأقل سعراً</option>
        </select>
      </div>
      <p class="count" id="count"></p><ul class="list" id="list"></ul><div class="pager" id="pager"></div>`;
    $('#q').oninput = e => { S.q = e.target.value; S.page = 1; drawList(); };
    $('#fo').onchange = e => { S.offer = e.target.value; S.page = 1; drawList(); };
    $('#fs').onchange = e => { S.sort = e.target.value; S.page = 1; drawList(); };
    drawList();
  },

  item(id) {
    setTitle('تفاصيل الإعلان');
    const a = db.ads().find(x => x.id === Number(id)), u = db.user();
    if (!a) { view.innerHTML = '<p class="empty">هذا الإعلان غير موجود أو تم حذفه.</p>'; return; }
    const mine = u && a.ownerId === u.uid, f = u && (db.favs()[u.uid] || []).includes(a.id);
    const st = { available: 'متاح', done: 'تم التسليم', hidden: 'مخفي من الإدارة' }[a.status];
    const row = (k, v) => v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : '';
    let acts = '';
    if (mine) acts = `<a class="btn" href="#add/${a.id}">تعديل</a>
      <button class="btn" data-act="state" data-id="${a.id}">${a.status === 'done' ? 'إعادته متاحاً' : 'تم التسليم'}</button>
      <button class="btn ghost" data-act="del" data-id="${a.id}">حذف</button>`;
    else acts = `<button class="btn solid" data-act="req" data-id="${a.id}" ${a.status !== 'available' ? 'disabled' : ''}>${a.offer === 'تبادل' ? 'اقترح تبادلاً' : 'اطلب ' + VERB[a.offer]}</button>
      <button class="btn" data-act="fav" data-id="${a.id}">${f ? '♥ في المفضلة' : '♡ أضف للمفضلة'}</button>`;
    if (isStaff(u) && !mine) acts += `<button class="btn ghost" data-act="${a.status === 'hidden' ? 'show' : 'hide'}" data-id="${a.id}">${a.status === 'hidden' ? 'إظهار الإعلان' : 'إخفاء الإعلان'}</button>`;
    if (u && u.role === 'admin' && !mine) acts += `<button class="btn ghost" data-act="del" data-id="${a.id}">حذف الإعلان</button>`;

    view.innerHTML = `
      <div class="detail">
        <span class="tag ${a.offer === 'بيع' ? 'sale' : 'ok'}">${esc(a.offer)}</span>
        <h2>${esc(a.title)}</h2>
        <p class="pr big">${priceText(a)}</p>
        <table class="facts">
          ${row('الحالة', a.cond)}${row('التصنيف', a.cat)}${row('التخصص', a.major)}${row('الجامعة', a.uni)}${row('ISBN', a.isbn)}
          ${row('صاحب الإعلان', nameOf(a.ownerId))}${row('الوصف', a.desc)}${row('حالة الإعلان', st)}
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
    const a = old || { offer: 'بيع', cat: 'كتاب', cond: 'جيد', major: myPrefs().major || MAJORS[0], uni: myPrefs().uni || '' };
    const opt = (list, cur) => list.map(x => `<option ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
    view.innerHTML = `
      <form class="form" id="f" novalidate>
        <label>عنوان الإعلان<input name="title" autocomplete="off" maxlength="90" value="${esc(a.title)}" placeholder="مثال: Data Structures - الطبعة الرابعة"></label>
        <div class="two">
          <label>التصنيف<select name="cat">${opt(CATS, a.cat)}</select></label>
          <label>نوع العملية<select name="offer" id="offer">${opt(OFFERS, a.offer)}</select></label>
        </div>
        <label id="priceRow">السعر بالشيكل<input name="price" type="number" min="1" max="9999" value="${esc(a.price)}"></label>
        <div class="two">
          <label>حالة المنتج<select name="cond">${opt(CONDS, a.cond)}</select></label>
          <label>التخصص<select name="major">${opt(MAJORS, a.major)}</select></label>
        </div>
        <label>الجامعة<input name="uni" autocomplete="off" maxlength="50" value="${esc(a.uni)}"></label>
        <label>ISBN (للكتب، اختياري)<input name="isbn" autocomplete="off" inputmode="numeric" dir="ltr" maxlength="17" value="${esc(a.isbn)}"></label>
        <label>الوصف<textarea name="desc" rows="3" maxlength="200" placeholder="الطبعة، ما فيه من تظليل، مكان التسليم المناسب...">${esc(a.desc)}</textarea></label>
        <p class="err" id="err"></p>
        <button class="btn solid" type="submit">${old ? 'حفظ التعديلات' : 'نشر الإعلان'}</button>
      </form>`;
    const showPrice = () => { $('#priceRow').hidden = $('#offer').value !== 'بيع'; };
    $('#offer').onchange = showPrice; showPrice();
    $('#f').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)), isbn = (d.isbn || '').replace(/[-\s]/g, '');
      let err = '';
      if (d.title.trim().length < 3) err = 'عنوان الإعلان قصير جداً';
      else if (d.offer === 'بيع' && !(Number(d.price) > 0)) err = 'اكتب سعراً صحيحاً';
      else if (isbn && !/^\d{10}(\d{3})?$/.test(isbn)) err = 'ISBN يجب أن يكون 10 أو 13 رقماً';
      if (err) { $('#err').textContent = err; return; }
      const rec = { ...a, title: d.title.trim(), cat: d.cat, offer: d.offer, price: d.offer === 'بيع' ? Number(d.price) : 0,
        cond: d.cond, major: d.major, uni: d.uni.trim(), isbn, desc: d.desc.trim() };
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
    const got = all.filter(x => x.a.ownerId === u.uid), sent = all.filter(x => x.r.by === u.uid);
    const empty = t => `<li class="empty">${t}</li>`;
    view.innerHTML = `
      <h3 class="sec">طلبات وصلتني</h3>
      <ul class="list">${got.length ? got.map(({ r, a }) => `<li class="row ad">
        <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
          <p class="note">${esc(nameOf(r.by))} - طلب ${VERB[a.offer]} - ${esc(r.date)}</p><p class="meta">${RSTATUS[r.status]}</p></div>
        <div class="side">${r.status === 'pending' ? `
          <button class="btn solid-s" data-act="accept" data-rid="${r.id}">قبول</button>
          <button class="btn ghost" data-act="reject" data-rid="${r.id}">رفض</button>` : r.status === 'accepted' ? `
          <button class="btn solid-s" data-act="done" data-rid="${r.id}">تم التسليم</button>` : ''}</div></li>`).join('')
        : empty('لا توجد طلبات واردة')}</ul>
      <h3 class="sec">طلبات أرسلتها</h3>
      <ul class="list">${sent.length ? sent.map(({ r, a }) => `<li class="row ad">
        <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
          <p class="note">من ${esc(nameOf(a.ownerId))} - ${esc(r.date)}</p><p class="meta">${RSTATUS[r.status]}</p></div>
        <div class="side">${r.status === 'pending' || r.status === 'rejected' ? `<button class="btn ghost" data-act="cancel" data-rid="${r.id}">${r.status === 'pending' ? 'إلغاء' : 'إزالة'}</button>` : ''}</div></li>`).join('')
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
      <div class="info"><p>${esc(n.text)}</p><p class="note">${esc(n.date)}</p></div></li>`).join('') : '<li class="empty">لا توجد إشعارات.</li>'}</ul>`;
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
          ? `<label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="off" inputmode="email" value="${STAFF.find(x => x.role === role).email}"></label>`
          : '<label>الرقم الجامعي<input name="uid" autocomplete="off" inputmode="numeric" dir="ltr" maxlength="10"></label>'}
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
          found = users.find(x => x.role === role && x.email === email);
          if (!found) err = 'البريد الإلكتروني التجريبي غير صحيح';
        }
      } else {
        const uid = (d.uid || '').trim();
        if (up) {
          if ((d.name || '').trim().length < 2) err = 'اكتب اسمك';
          else if (!/^\d{6,10}$/.test(uid)) err = 'الرقم الجامعي من 6 إلى 10 أرقام';
          else if (users.some(x => x.uid === uid)) err = 'هذا الرقم الجامعي مسجل من قبل';
          else {
            found = { uid, name: d.name.trim(), role: 'student' };
            const l = load(KEY.users, []); l.push(found); save(KEY.users, l);
          }
        } else {
          found = users.find(x => x.role === 'student' && x.uid === uid);
          if (!found) err = 'الرقم الجامعي التجريبي غير صحيح';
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
        <p class="note">${esc(nameOf(a.ownerId))} - ${a.status === 'hidden' ? 'مخفي' : a.status === 'done' ? 'تم التسليم' : 'ظاهر'}</p></div>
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
        <p class="note">ملف CSV بالأعمدة: ISBN، اسم الكتاب، السعر (بالشيكل). السطر الأول يمكن أن يكون عناوين الأعمدة.</p>
        <input type="file" id="file" accept=".csv,text/csv">
        <textarea id="csv" rows="5" dir="ltr" placeholder="1001,Data Structures,20&#10;1002,Java Programming,25"></textarea>
        <button class="btn solid" type="submit">فحص البيانات</button>
      </form><div id="sum"></div>`;
    $('#file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => $('#csv').value = t); };
    $('#imf').onsubmit = e => {
      e.preventDefault();
      pending = parseCsv($('#csv').value);
      const { ok, bad } = pending;
      $('#sum').innerHTML = `<div class="detail"><h2>ملخص الفحص</h2>
        <p class="note">صالح للاستيراد: <b>${ok.length}</b> - مرفوض: <b>${bad.length}</b></p>
        ${bad.length ? `<ul class="errs">${bad.map(b => `<li>سطر ${b.line}: ${esc(b.err)} <span dir="ltr">(${esc(b.text)})</span></li>`).join('')}</ul>` : ''}
        ${ok.length ? `<button class="btn solid" data-act="doimport">تأكيد استيراد ${ok.length} كتاب</button>` : ''}</div>`;
    };
  }
};

function parseCsv(txt) {
  const rows = txt.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (rows.length && !/^\d/.test(rows[0].split(/[,;\t]/)[0].replace(/[-\s]/g, ''))) rows.shift();
  const seen = new Set(db.ads().map(a => a.isbn).filter(Boolean)), ok = [], bad = [];
  rows.forEach((line, n) => {
    const [i, t, p] = line.split(/[,;\t]/).map(x => (x || '').trim());
    const isbn = i.replace(/[-\s]/g, ''), price = (p || '').replace(/\s*شيكل/, '');
    let err = '';
    if (!/^\d{10}(\d{3})?$/.test(isbn)) err = 'ISBN غير صالح (10 أو 13 رقماً)';
    else if (!t) err = 'اسم الكتاب ناقص';
    else if (price === '' || isNaN(price) || Number(price) < 0) err = 'السعر غير صالح';
    else if (seen.has(isbn)) err = 'ISBN مكرر';
    if (err) bad.push({ line: n + 1, text: line, err }); else { seen.add(isbn); ok.push({ isbn, title: t, price: Number(price) }); }
  });
  return { ok, bad };
}

function setAd(id, fn) { const l = db.ads(), a = l.find(x => x.id === id); if (a) { fn(a); db.setAds(l); } }
function setReq(rid, fn) { const l = db.reqs(), r = l.find(x => x.id === rid); if (r) { fn(r, db.ads().find(a => a.id === r.adId)); db.setReqs(l); } }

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
      const a = db.ads().find(x => x.id === id), l = db.reqs();
      if (l.some(r => r.adId === id && r.by === u.uid && r.status !== 'rejected')) { toast('أرسلت طلباً لهذا الإعلان من قبل', true); return; }
      l.unshift({ id: Date.now(), adId: id, by: u.uid, status: 'pending', date: new Date().toLocaleDateString('ar-EG') });
      db.setReqs(l);
      const want = db.prefs()[a.ownerId];
      if (!want || !want.notify || want.notify.includes(a.cat)) push(a.ownerId, `${u.name} أرسل طلب ${VERB[a.offer]} على "${a.title}"`);
      toast('تم إرسال طلبك'); break;
    }
    case 'accept': case 'reject': setReq(rid, (r, a) => {
      r.status = b.dataset.act === 'accept' ? 'accepted' : 'rejected';
      push(r.by, `${r.status === 'accepted' ? 'تم قبول' : 'تم رفض'} طلبك على "${a.title}"`);
    }); route(); break;
    case 'done': setReq(rid, (r, a) => { r.status = 'done'; push(r.by, `تم تسليم "${a.title}"`); });
      setAd(db.reqs().find(r => r.id === rid).adId, a => a.status = 'done'); route(); break;
    case 'cancel': db.setReqs(db.reqs().filter(r => r.id !== rid)); route(); break;

    case 'state': setAd(id, a => a.status = a.status === 'done' ? 'available' : 'done'); route(); break;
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
      pending.ok.forEach((x, i) => l.unshift({ id: t + i, title: x.title, cat: 'كتاب', offer: 'بيع', price: x.price, cond: 'جيد', major: 'أخرى',
        uni: '', desc: '', isbn: x.isbn, ownerId: u.uid, status: 'available', date: new Date().toLocaleDateString('ar-EG') }));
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
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(true); });

$('#back').onclick = () => history.length > 1 ? history.back() : (location.hash = 'home');

function drawAuth() {
  const u = db.user();
  $('#hAuth').innerHTML = u ? `<a class="h-user" href="#me">${esc(u.name)}</a>` : '<a class="h-login" href="#me">تسجيل الدخول</a>';
}

function badge() {
  const u = db.user(), n = u ? db.notes().filter(x => x.to === u.uid && !x.read).length : 0;
  $('#nb').textContent = n; $('#nb').hidden = !n;
}

function route() {
  const [name, arg] = (location.hash.slice(1) || 'home').split('/');
  const fn = views[name] || views.home;
  const tab = { item: 'home', favs: 'me', admin: 'me', settings: 'me', contact: 'me', login: 'me' }[name] || (views[name] ? name : 'home');
  document.querySelectorAll('.main-nav a').forEach(a => a.classList.toggle('on', a.dataset.r === tab));
  $('#back').hidden = !(['item', 'favs', 'admin', 'settings', 'contact', 'login'].includes(name) || (name === 'add' && arg));
  closeMenu();
  $('#hero').innerHTML = '';
  $('#pageHead').hidden = !views[name] || name === 'home';
  fn(arg); badge(); drawAuth(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
applyTheme(load(KEY.theme, 'olive'));
route();

if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(l => l.forEach(x => x.unregister())).catch(() => {});
if (window.caches) caches.keys().then(l => l.forEach(k => caches.delete(k))).catch(() => {});
