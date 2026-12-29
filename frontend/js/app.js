const categoryLabels = () => state.refs.categories.map(c => categories[c.name]).filter(Boolean);
const OFFERS = Object.values(offers);
const CONDS = Object.values(conditions).slice(0,4), FORMS = Object.values(conditions).slice(4);
const PERIODS = Object.values(periods), REASONS = Object.values(reasons);
const ROLE = { student: 'طالب', moderator: 'مشرف', admin: 'مدير النظام' };
const RSTATUS = { cancelled:'ملغي', pending: 'بانتظار الرد', accepted: 'تم القبول', rejected: 'تم الرفض', done: 'تم التسليم', returned: 'انتهى الطلب' };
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
const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nameOf = uid => state.names.get(uid) || 'طالب';
const isStaff = u => u && ['admin','moderator'].includes(u.role);
const myPrefs = () => state.preferences;
const choices = (key, selected) => '<option value="">بدون</option>' + state.refs[key].map(x =>
  '<option value="'+x.id+'" '+(x.id === selected ? 'selected' : '')+'>'+esc(x.name)+'</option>').join('');
const favorite = id => state.favorites.some(p => p.id === id);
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
function needLogin() {
  if (db.user()) return false;
  toast('سجّل الدخول أولاً', true); location.hash = 'me'; return true;
}
let searchRevision = 0, searchTimer;
async function drawList() {
  const current = ++searchRevision, pageVersion = revision;
  const params = new URLSearchParams({
    q:S.q.trim(), sort:S.sort, page:S.page-1, size:PER, availability:S.av === 'all' ? 'all' : 'available'
  });
  if (S.cat) params.set('categoryId',categoryId(S.cat));
  if (S.offer) params.set('offerType',code(offers,S.offer));
  $('#count').textContent = 'جارٍ البحث…';
  try {
    const result = await api('/products?'+params);
    if (current !== searchRevision || revision !== pageVersion) return;
    const pages = Math.max(1,result.totalPages);
    if (S.page > pages) { S.page = pages; return drawList(); }
    const part = state.ads = result.content.map(p => listing(p,state));
    $('#count').textContent = result.totalElements + ' نتيجة';
    $('#total').textContent = result.totalElements;
    $('#list').innerHTML = part.length ? part.map(card).join('')
      : '<li class="empty">لا توجد إعلانات مطابقة. <a class="lnk" href="#add">أضف إعلاناً</a></li>';
  $('#pager').innerHTML = pages > 1 ? `
    <button data-act="page" data-p="${S.page - 1}" ${S.page === 1 ? 'disabled' : ''}>السابق</button>
    <span>${S.page} / ${pages}</span>
    <button data-act="page" data-p="${S.page + 1}" ${S.page === pages ? 'disabled' : ''}>التالي</button>` : '';
  } catch (error) {
    if (current !== searchRevision || revision !== pageVersion) return;
    $('#count').textContent = error.message;
    $('#list').replaceChildren();
    $('#pager').innerHTML = '<button data-act="retry">إعادة المحاولة</button>';
  }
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
  const u = db.user(), f = u && favorite(a.id);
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

const views = {
  home() {
    setTitle('UniMarket');
    if (!categoryLabels().includes(S.cat)) S.cat = '';
    const dn = state.orders.filter(r => ['done','returned'].includes(r.status)).length;
    $('#hero').innerHTML = `
      <section class="hero"><div class="inner">
        <h2>سوق الطلاب لاستعارة وتبادل الكتب والسلايدات</h2>
        <p>استعر أو بادل كتبك وسلايداتك مع زملائك في الجامعة، بدون أي شراء.</p>
        <input type="search" id="q" name="search-q" autocomplete="off" enterkeyhint="search" value="${esc(S.q)}" placeholder="اسم الكتاب أو الدكتور أو التخصص">
      </div></section>`;
    view.innerHTML = `
      <div class="strip"><span><b id="total">…</b> نتيجة للبحث</span><span><b>${dn}</b> طلب مكتمل بحسابك</span></div>
      <div class="chips" id="chips">${['', ...categoryLabels()].map(t => `<button data-act="cat" data-t="${t}" class="${t === S.cat ? 'on' : ''}">${t || 'الكل'}</button>`).join('')}</div>
      <div class="filters">
        <select id="fo" aria-label="نوع العرض"><option value="">كل العروض</option>${OFFERS.map(o => `<option ${o === S.offer ? 'selected' : ''}>${o}</option>`).join('')}</select>
        <select id="fa" aria-label="التوفر"><option value="av" ${S.av === 'av' ? 'selected' : ''}>المتاح فقط</option><option value="all" ${S.av === 'all' ? 'selected' : ''}>الكل مع غير المتاح</option></select>
        <select id="fs" aria-label="الترتيب">
          <option value="rel" ${S.sort === 'rel' ? 'selected' : ''}>الأكثر تطابقاً</option>
          <option value="new" ${S.sort === 'new' ? 'selected' : ''}>الأحدث</option>
        </select>
      </div>
      <p class="count" id="count"></p><ul class="list" id="list"></ul><div class="pager" id="pager"></div>`;
    $('#q').oninput = e => {
      S.q = e.target.value; S.page = 1; searchRevision++;
      clearTimeout(searchTimer); searchTimer = setTimeout(drawList,250);
    };
    $('#fo').onchange = e => { S.offer = e.target.value; S.page = 1; drawList(); };
    $('#fs').onchange = e => { S.sort = e.target.value; S.page = 1; drawList(); };
    $('#fa').onchange = e => { S.av = e.target.value; S.page = 1; drawList(); };
    drawList();
  },

  item(id) {
    setTitle('تفاصيل الإعلان');
    const a = db.ads().find(x => x.id === Number(id)), u = db.user();
    if (!a) { view.innerHTML = '<p class="empty">هذا الإعلان غير موجود أو تم حذفه.</p>'; return; }
    const mine = u && a.ownerId === u.uid, f = u && favorite(a.id);
    const row = (k, v) => v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : '';
    let acts = '';
    if (mine) acts = `<a class="btn" href="#add/${a.id}">تعديل</a>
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
          ${row('صاحب الإعلان', nameOf(a.ownerId))}${row('المساق', a.courseName)}${row('ISBN', a.isbn)}${row('الوصف', a.desc)}
        </table>
        <div class="acts">${acts}</div>
        ${u && !mine ? `<details class="rep"><summary>الإبلاغ عن الإعلان</summary>
          <form id="rf"><select name="reason">${REASONS.map(r => `<option>${r}</option>`).join('')}</select>
          <button class="btn" type="submit">إرسال البلاغ</button></form></details>` : ''}
      </div>`;
    const rf = $('#rf');
    if (rf) rf.onsubmit = e => {
      e.preventDefault();
      run(rf, async () => {
        await api('/reports','POST',{ productId:a.id, reason:code(reasons,new FormData(rf).get('reason')) });
        rf.closest('details').open = false;
        toast('وصل البلاغ إلى المشرفين');
      });
    };
  },

  add(id) {
    const u = db.user();
    setTitle(id ? 'تعديل الإعلان' : 'إعلان جديد');
    if (needLogin()) return;
    const old = id ? db.ads().find(x => x.id === Number(id) && x.ownerId === u.uid) : null;
    if (id && !old) { view.innerHTML = '<p class="empty">لا يمكنك تعديل هذا الإعلان.</p>'; return; }
    const available = categoryLabels();
    if (!available.length) {
      view.innerHTML = '<p class="empty">لا توجد تصنيفات متاحة للنشر حاليًا.</p>';
      return;
    }
    const a = old || { offer:'استعارة', cat:available[0], cond:available[0] === 'كتاب' ? 'جيد' : FORMS[0], majorId:myPrefs().preferredMajorId ?? u.majorId,
      universityId:myPrefs().preferredUniversityId ?? u.universityId };
    const opt = (list, cur) => list.map(x => `<option ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
    const conds = c => c === 'سلايدات' ? FORMS : CONDS;
    view.innerHTML = `
      <form class="form" id="f" novalidate>
        <label>عنوان الإعلان<input name="title" autocomplete="off" maxlength="200" value="${esc(a.title)}" placeholder="مثال: هياكل البيانات - الطبعة الرابعة"></label>
        <div class="two">
          <label>التصنيف<select name="cat" id="cat">${opt(categoryLabels(), a.cat)}</select></label>
          <label>نوع العملية<select name="offer" id="offer">${opt(OFFERS, a.offer)}</select></label>
        </div>
        <div class="two">
          <label>حالة النسخة<select name="cond" id="cond">${opt(conds(a.cat), a.cond)}</select></label>
          <label>التخصص<select name="major">${choices('majors', a.majorId)}</select></label>
        </div>
        <label>اسم الدكتور<input name="doctor" autocomplete="off" maxlength="60" value="${esc(a.doctor)}" placeholder="مثال: د. أحمد خالد"></label>
        <label id="wantRow">ماذا تريد بالمقابل؟<input name="want" autocomplete="off" maxlength="100" value="${esc(a.want)}" placeholder="مثال: كتاب قواعد البيانات أو سلايدات مادة الشبكات"></label>
        <label id="periodRow">مدة الاستعارة<select name="period">${opt(PERIODS, a.period || PERIODS[0])}</select></label>
        <label>مكان التسليم المناسب<input name="place" autocomplete="off" maxlength="60" value="${esc(a.place)}" placeholder="مثال: أمام مكتبة الكلية"></label>
        <label>الجامعة<select name="uni">${choices('universities',a.universityId)}</select></label>
        <label>المساق<select name="course"></select></label>
        <label id="isbnRow">ISBN اختياري<input name="isbn" value="${esc(a.isbn)}" maxlength="32">
          <button class="btn" type="button" data-act="lookup">جلب عنوان الكتاب</button></label>
        <label>الوصف<textarea name="desc" rows="3" maxlength="10000" placeholder="الطبعة أو السنة، ما فيه من تظليل، مكان التسليم المناسب...">${esc(a.desc)}</textarea></label>
        <p class="err" id="err"></p>
        <button class="btn solid" type="submit">${old ? 'حفظ التعديلات' : 'نشر الإعلان'}</button>
      </form>`;
    const fields = $('#f').elements;
    function fillCourses(initial) {
      const courses = state.refs.courses.filter(c => (!fields.uni.value || c.universityId === Number(fields.uni.value))
        && (!fields.major.value || c.majorId === Number(fields.major.value)));
      const selected = initial && courses.find(c => c.courseCode === a.courseCode && c.courseName === a.courseName);
      fields.course.innerHTML = '<option value="">بدون</option>' + courses.map(c =>
        '<option value="'+c.id+'" '+(c === selected ? 'selected' : '')+'>'+esc(c.courseCode+' • '+c.courseName)+'</option>').join('');
      if (initial && a.courseName && !selected) fields.course.add(new Option(a.courseName,'legacy',true,true));
    }
    fillCourses(true);
    fields.major.onchange = fields.uni.onchange = () => fillCourses(false);
    fields.course.onchange = () => {
      const row = state.refs.courses.find(c => c.id === Number(fields.course.value));
      if (row) { fields.uni.value = row.universityId; fields.major.value = row.majorId; }
    };
    $('#isbnRow').hidden = a.cat !== 'كتاب';
    $('#cat').onchange = e => { $('#isbnRow').hidden = e.target.value !== 'كتاب'; const l = conds(e.target.value), c = $('#cond').value; $('#cond').innerHTML = opt(l, l.includes(c) ? c : l[0]); };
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
      run(e.target, async () => {
        const saved = await api(old ? '/products/'+old.id : '/products', old ? 'PUT' : 'POST', productBody(d,old));
        if (!e.target.isConnected) return;
        toast(old ? 'تم حفظ التعديلات' : 'تم نشر الإعلان');
        location.hash = 'item/'+saved.id;
      });
    };
  },

  reqs() {
    setTitle('طلباتي');
    const u = db.user();
    if (!u) { view.innerHTML = '<p class="empty">سجّل الدخول لتتابع طلباتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'; return; }
    const all = state.orders.map(r => ({ r, a:{ id:r.productId, title:r.productTitle, ownerId:r.ownerId, offer:offers[r.orderType] } }));
    const got = all.filter(x => x.a.ownerId === u.uid).sort((x, y) => (y.r.status === 'pending') - (x.r.status === 'pending') || y.r.id - x.r.id);
    const sent = all.filter(x => x.r.by === u.uid).sort((x, y) => y.r.id - x.r.id);
    const np = got.filter(x => x.r.status === 'pending').length;
    const empty = t => `<li class="empty">${t}</li>`;
    const hint = { cancelled:'تم إلغاء الطلب', pending: 'بانتظار رد صاحب الإعلان', accepted: 'تم قبول طلبك، تواصل مع صاحب الإعلان للتسليم', rejected: 'لم يتم قبول طلبك', done: 'تم التسليم', returned: 'انتهى هذا الطلب' };
    const gotBtns = (r, a) => r.status === 'pending'
      ? `<button class="btn solid-s" data-act="accept" data-rid="${r.id}">قبول</button><button class="btn ghost" data-act="reject" data-rid="${r.id}">رفض</button>`
      : r.status === 'accepted'
        ? `<button class="btn solid-s" data-act="done" data-rid="${r.id}">تم التسليم</button><button class="btn ghost" data-act="cancel" data-rid="${r.id}">إلغاء الحجز</button>`
        : r.status === 'done' && a.offer === 'استعارة' ? `<button class="btn ghost" data-act="return" data-rid="${r.id}">تم الإرجاع</button>` : '';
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
        <div class="side">${r.status === 'pending' || r.status === 'accepted' ? '<button class="btn ghost" data-act="cancel" data-rid="' + r.id + '">إلغاء الطلب</button>' : ''}</div></li>`).join('')
        : empty('لم ترسل طلباً بعد. <a class="lnk" href="#home">تصفح الإعلانات</a>')}</ul>`;
  },

  favs() {
    setTitle('المفضلة');
    if (needLogin()) return;
    const l = state.ads;
    view.innerHTML = `<ul class="list fav">${l.length ? l.map(card).join('') : '<li class="empty">لم تحفظ أي إعلان بعد.</li>'}</ul>`;
  },

  notes() {
    setTitle('الإشعارات');
    const u = db.user();
    if (!u) { view.innerHTML = '<p class="empty">سجّل الدخول لترى إشعاراتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'; return; }
    view.innerHTML = '<button class="btn" data-act="readall">تحديد الكل كمقروء</button><ul class="list">' +
      (state.notes.map(n => '<li class="row note-row '+(n.read ? '' : 'unread')+'"><div class="info"><a href="#'+
        (n.type === 'NEW_PRODUCT' ? 'item/'+Number(n.refId) : 'reqs')+'">'+esc(n.message)+'</a><p>'+esc(dateOf(n.createdAt))+'</p></div>'+
        (n.read ? '' : '<button class="btn" data-act="read" data-id="'+esc(n.id)+'">قرأت</button>')+'</li>').join('') ||
        '<li class="empty">لا توجد إشعارات.</li>')+'</ul>';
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
        <p class="note">${ROLE[u.role]} - ${esc(u.studentNumber || u.email)}</p>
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
    const role = Object.hasOwn(LOGIN,arg) ? arg : 'student', c = LOGIN[role], staff = role !== 'student';
    setTitle(c.title);
    const cur = db.user();
    if (cur) { location.hash = cur.role === 'student' ? 'home' : 'admin'; return; }
    let up = false;
    view.innerHTML = `
      ${staff ? '' : '<div class="chips" id="mode"><button class="on" data-up="0">دخول</button><button data-up="1">حساب جديد</button></div>'}
      <form class="form" id="f" novalidate>
        <p class="note">${c.hint}</p>
        ${staff ? '' : '<div hidden id="academicRows"><label>الجامعة (اختياري)<select name="universityId">'+choices('universities')+'</select></label>'+
          '<label>التخصص (اختياري)<select name="majorId">'+choices('majors')+'</select></label></div>'}
        <label id="nameRow" hidden>الاسم<input name="name" autocomplete="off" maxlength="30" placeholder="اسمك كما يظهر للطلاب"></label>
        <label id="emailRow" hidden>البريد الإلكتروني<input name="signupEmail" type="email" autocomplete="email" dir="ltr"></label>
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
      $('#academicRows').hidden = !up;
      $('#nameRow').hidden = !up;
      $('#emailRow').hidden = !up;
      $('#f').elements.pass.autocomplete = up ? 'new-password' : 'current-password';
      $('#send').textContent = up ? 'إنشاء الحساب' : 'دخول';
      $('#err').textContent = '';
    };
    $('#f').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      const body = { password:d.pass };
      if (staff) body.email = d.email.trim();
      else body.studentNumber = d.uid.trim();
      if (up) {
        if (!d.signupEmail.trim() || d.name.trim().length < 2 || d.pass.length < 8) {
          $('#err').textContent = 'أدخل الاسم والبريد وكلمة مرور من 8 أحرف على الأقل'; return;
        }
        Object.assign(body,{ fullName:d.name.trim(), email:d.signupEmail.trim(),
          universityId:Number(d.universityId) || null, majorId:Number(d.majorId) || null });
      }
      run(e.target, async () => {
        const result = await api(up ? '/auth/register' : '/auth/login','POST',body);
        if (result.user.role.toLowerCase() !== role) throw new Error('اختر طريقة الدخول المطابقة لدور الحساب');
        if (!e.target.isConnected) return;
        changeSession(result.token);
        location.hash = staff ? 'admin' : 'home';
      });
    };
  },

  settings() {
    setTitle('الإعدادات');
    const u = db.user(), p = myPrefs(), nt = p.categoryIds || [];
    view.innerHTML = `
      <h3 class="sec">لون التطبيق</h3>
      <div class="panel-box">${swatches()}</div>
      ${u ? `<h3 class="sec">تفضيلاتي</h3>
      <form class="form" id="pf">
        <label>تخصصي المفضل<select name="major">${choices('majors',p.preferredMajorId)}</select></label>
        <label>جامعتي المفضلة<select name="uni">${choices('universities',p.preferredUniversityId)}</select></label>
        <label>المدينة<input name="city" maxlength="100" value="${esc(p.preferredCity)}"></label>
        <label class="chk"><input type="checkbox" name="email" ${p.emailNotifications ? 'checked' : ''}>إشعارات البريد الإلكتروني</label>
        <fieldset><legend>أريد إشعارات عن</legend>${categoryLabels().map(c => `<label class="chk"><input type="checkbox" name="notify" value="${c}" ${nt.includes(categoryId(c)) ? 'checked' : ''}>${c}</label>`).join('')}</fieldset>
        <button class="btn solid" type="submit">حفظ التفضيلات</button>
      </form>` : '<p class="empty">سجّل الدخول لضبط تخصصك وإشعاراتك.<br><a class="lnk" href="#me">تسجيل الدخول</a></p>'}`;
    if (!u) return;
    $('#pf').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      mutate(e.target,'/preferences','PUT',{ preferredMajorId:Number(fd.get('major')) || null,
        preferredUniversityId:Number(fd.get('uni')) || null, preferredCity:fd.get('city') || null,
        emailNotifications:fd.has('email'), categoryIds:fd.getAll('notify').map(categoryId) },'تم حفظ التفضيلات');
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
        <p>${esc(m.text)}</p>${m.reply ? "<p>الرد • "+esc(m.reply)+"</p>" : ""}<p class="note">${esc(dateOf(m.createdAt))}</p></div></li>`).join('') : '<li class="empty">لا توجد رسائل سابقة</li>'}</ul>`;
    $('#cf').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      if (d.text.trim().length < 10) { $('#err').textContent = 'اشرح الموضوع في 10 أحرف على الأقل'; return; }
      mutate(e.target,'/support','POST',{...d,to},'تم إرسال رسالتك');
    };
  },

  admin() {
    setTitle('لوحة الإدارة');
    const u = db.user();
    if (!isStaff(u)) { view.innerHTML = '<p class="empty">هذه الصفحة للمشرفين والمدير فقط.</p>'; return; }
    const msgs = ['msgs','الرسائل'];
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
  if (!Object.hasOwn(THEMES,t)) t = 'olive';
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').content = THEMES[t][1];
  try { localStorage.setItem('mk5_theme',JSON.stringify(t)); } catch {}
}

function meter(title, pairs) {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  return `<div class="stat wide"><h4>${title}</h4>${pairs.length ? pairs.map(([k, n]) =>
    `<div class="meter"><span>${esc(k)}</span><i style="width:${n / max * 100}%"></i><b>${n}</b></div>`).join('') : '<p class="note">لا توجد بيانات</p>'}</div>`;
}
let pending = null;
const panels = {
  msgs() {
    const u = db.user(), l = db.msgs().filter(m => u.role === 'admin' || m.to === 'mod');
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(m => `<li class="row ad">
      <div class="info"><h2>${esc(m.kind)}</h2>
        <p class="meta">${m.to === 'mod' ? 'للمشرف' : 'مشكلة تقنية'} - من ${esc(m.from)} - ${esc(dateOf(m.createdAt))}</p>
        ${m.ref ? `<p class="note">المقصود: ${esc(m.ref)}</p>` : ''}<p>${esc(m.text)}</p></div>
      <div class="side">${m.status === 'open' ? `<button class="btn solid-s" data-act="closemsg" data-id="${esc(m.id)}">رد ومعالجة</button>` : '<span class="tag ok">تمت المعالجة</span>'}</div></li>`).join('')
      : '<li class="empty">لا توجد رسائل</li>'}</ul>`;
  },

  dash() {
    const d = state.dashboard;
    const pairs = rows => rows.map(r => [categories[r.label] || offers[r.label] || r.label,r.value]);
    $('#panel').innerHTML = `
      <div class="stats">
        <div class="stat"><b>${d.users}</b>مستخدمون</div>
        <div class="stat"><b>${d.productsTotal}</b>إعلانات منشورة</div>
        <div class="stat"><b>${d.productsAvailable}</b>إعلانات متاحة</div>
        <div class="stat"><b>${d.ordersCompleted}</b>طلبات مكتملة</div>
        <div class="stat"><b>${d.ordersPending}</b>طلبات معلقة</div>
        <div class="stat"><b>${d.reportsPending}</b>بلاغات مفتوحة</div>
      </div>
      ${meter('الإعلانات حسب التصنيف', pairs(d.productsByCategory))}
      ${meter('الإعلانات حسب نوع العملية', pairs(d.productsByOfferType))}
      ${meter('أكثر التخصصات استخداماً', pairs(d.topMajors))}`;
  },

  ads() {
    const l = state.ads;
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(a => `<li class="row ad">
      <div class="info"><h2><a href="#item/${a.id}">${esc(a.title)}</a></h2>
        <p class="note">${esc(nameOf(a.ownerId))} - ${availLabel(a)}</p></div>
      <div class="side">
        <button class="btn ghost" data-act="${a.status === 'hidden' ? 'show' : 'hide'}" data-id="${a.id}">${a.status === 'hidden' ? 'إظهار' : 'إخفاء'}</button>
        ${db.user().role === 'admin' ? `<button class="btn ghost" data-act="del" data-id="${a.id}">حذف</button>` : ''}</div></li>`).join('')
      : '<li class="empty">لا توجد إعلانات</li>'}</ul>`;
  },

  reps() {
    const l = state.reports;
    $('#panel').innerHTML = `<ul class="list">${l.length ? l.map(r => {
      const a = { id:r.productId, title:r.productTitle };
      return `<li class="row ad"><div class="info"><h2>${a ? `<a href="#item/${a.id}">${esc(a.title)}</a>` : 'إعلان محذوف'}</h2>
        <p class="note">السبب: ${esc(reasons[r.reason])} - من ${esc(r.reporter)}</p></div>
        <div class="side">${a ? `<button class="btn solid-s" data-act="hiderep" data-rid="${r.id}">إخفاء الإعلان</button>` : ''}
        <button class="btn ghost" data-act="closerep" data-rid="${r.id}">تجاهل</button></div></li>`;
    }).join('') : '<li class="empty">لا توجد بلاغات مفتوحة</li>'}</ul>`;
  },

  users() {
    $('#panel').innerHTML = '<ul class="list">'+state.users.map(x =>
      '<li class="row ad"><div class="info"><h2>'+esc(x.name)+'</h2><p>'+esc(x.studentNumber || x.email)+' • '+ROLE[x.role]+'</p></div>'+
      (x.uid === state.user.uid ? '' : '<div class="side"><select aria-label="الدور" id="role'+x.uid+'">'+
        Object.entries(ROLE).map(([key,label]) => '<option value="'+key.toUpperCase()+'" '+(x.role === key ? 'selected' : '')+'>'+label+'</option>').join('')+
        '</select><button class="btn" data-act="role" data-id="'+x.uid+'">حفظ الدور</button>'+
        '<button class="btn" data-act="active" data-id="'+x.uid+'">'+(x.isActive ? 'تعطيل' : 'تفعيل')+'</button></div>')+
      '</li>').join('')+'</ul>';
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
    const csv = $('#csv');
    csv.oninput = () => { pending = null; $('#sum').replaceChildren(); };
    $('#file').onchange = e => {
      const file = e.target.files[0];
      if (file) run(e.target,async () => {
        if (file.size > 2097152) throw new Error('الحد الأقصى للملف 2 ميغابايت');
        csv.value = await file.text();
        csv.oninput();
      });
    };
    $('#imf').onsubmit = e => {
      e.preventDefault();
      const data = new FormData(), original = csv.value;
      data.set('file',new Blob([original],{type:'text/csv'}),'books.csv');
      run(e.target,async () => {
        const { valid:ok, errors:bad } = await api('/admin/import/books/preview','POST',data);
        if (!csv.isConnected || csv.value !== original) return;
        pending = data;
        $('#sum').innerHTML = `<div class="detail"><h2>ملخص الفحص</h2>
          <p class="note">صالح للاستيراد: <b>${ok.length}</b> - مرفوض: <b>${bad.length}</b></p>
          ${bad.length ? `<ul class="errs">${bad.map(b => `<li>سطر ${b.line}: ${esc(b.message)}</li>`).join('')}</ul>` : ''}
          ${ok.length ? `<button class="btn solid" data-act="doimport">تأكيد استيراد ${ok.length} كتاب</button>` : ''}</div>`;
      });
    };
  }
};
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
  f.elements.msg.focus();
  m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
  f.onsubmit = e => {
    e.preventDefault();
    const t = f.elements.msg.value.trim();
    if (t.length < 3) { f.querySelector('.err').textContent = 'اكتب ما تعرضه بالمقابل'; return; }
    sendReq(a,t,f);
  };
}
async function run(control, task) {
  if (control.dataset.busy) return;
  const version = revision;
  const button = control.querySelector('[type=submit]') || control;
  const errorBox = control.querySelector('.err');
  if (errorBox) errorBox.textContent = '';
  control.dataset.busy = 'true';
  button.disabled = true;
  try { await task(); }
  catch (error) {
    if (version !== revision) return;
    if (errorBox) errorBox.textContent = error.message;
    else toast(error.message,true);
  } finally {
    delete control.dataset.busy;
    button.disabled = false;
  }
}

function mutate(control,path,method,data,message,destination) {
  const version = revision;
  return run(control, async () => {
    await api(path,method,data);
    if (version !== revision) return;
    closeModal();
    toast(message || 'تم الحفظ');
    if (destination && location.hash !== '#'+destination) location.hash = destination;
    else await route(true);
  });
}

function sendReq(a,msg,control) {
  mutate(control,'/orders','POST',{ productId:a.id, orderType:code(offers,a.offer),
    exchangeOfferText:msg || null },'تم إرسال الطلب');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = Number(b.dataset.id), rid = Number(b.dataset.rid), u = db.user();

  switch (b.dataset.act) {
    case 'cat': S.cat = b.dataset.t; S.page = 1;
      document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x === b)); drawList(); break;
    case 'page': S.page = Number(b.dataset.p); drawList(); break;
    case 'tab': S.tab = b.dataset.t; route(); break;
    case 'retry': route(); break;
    case 'logout': changeSession(null); if (location.hash === '#home') route(); else location.hash = 'home'; break;
    case 'theme':
      applyTheme(b.dataset.t);
      document.querySelectorAll('.swatches').forEach(x => x.outerHTML = swatches()); break;
    case 'fav':
      if (!needLogin()) mutate(b,'/favorites/'+id, favorite(id) ? 'DELETE' : 'PUT',undefined,
        favorite(id) ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
      break;
    case 'lookup': {
      const form = b.form;
      const isbn = form.elements.isbn.value.replace(/[\s-]/g,'');
      if (!isbn) return toast('أدخل ISBN أولًا',true);
      run(b,async () => {
        const book = await api('/external/books/'+encodeURIComponent(isbn));
        if (book.title) form.elements.title.value = book.title;
      });
      break;
    }
    case 'req': {
      if (needLogin()) return;
      const a = db.ads().find(x => x.id === id);
      if (!a || a.status !== 'available') { toast('هذا الإعلان غير متاح حالياً', true); route(); break; }
      if (a.ownerId === u.uid) { toast('لا يمكنك طلب إعلانك', true); break; }
      if (activeReq(id, u.uid)) { toast('أرسلت طلباً لهذا الإعلان من قبل', true); break; }
      if (a.offer === 'تبادل') askExchange(a); else sendReq(a, '',b);
      break;
    }
    case 'accept': case 'reject': case 'cancel': case 'done': case 'return': {
      const status = {accept:'ACCEPTED',reject:'REJECTED',cancel:'CANCELLED',done:'COMPLETED',return:'RETURNED'}[b.dataset.act];
      mutate(b,'/orders/'+rid+'/status','PATCH',{ status },'تم تحديث الطلب');
      break;
    }
    case 'hide': case 'show':
      mutate(b,'/products/'+id+'/visibility','PATCH',{hidden:b.dataset.act === 'hide'}); break;
    case 'del':
      if (confirm('هل تريد حذف هذا الإعلان؟')) mutate(b,'/products/'+id,'DELETE',undefined,'تم حذف الإعلان',location.hash === '#admin' ? 'admin' : 'me');
      break;
    case 'hiderep': case 'closerep': {
      const hideProduct = b.dataset.act === 'hiderep';
      mutate(b,'/moderation/reports/'+rid,'PATCH',{hideProduct,status:hideProduct ? 'ACTION_TAKEN' : 'DISMISSED'}); break;
    }
    case 'active': case 'role': {
      const user = state.users.find(x => x.uid === id);
      const data = b.dataset.act === 'active' ? {active:!user.isActive} : {role:$('#role'+id).value};
      if (confirm('تأكيد تعديل حساب '+user.name+'؟')) mutate(b,'/admin/users/'+id,'PATCH',data);
      break;
    }
    case 'closemsg': {
      const reply = prompt('اكتب ردًا أو اتركه فارغًا لإغلاق الرسالة');
      if (reply !== null) mutate(b,'/support/'+b.dataset.id+'/resolve','PATCH',reply.trim() ? {reply:reply.trim()} : {});
      break;
    }
    case 'read': mutate(b,'/notifications/'+b.dataset.id+'/read','POST'); break;
    case 'readall': mutate(b,'/notifications/read-all','POST'); break;
    case 'doimport':
      if (pending) run(b,async () => {
        const result = await api('/admin/import/books/confirm','POST',pending);
        toast('تم استيراد '+result.validRows+' كتاب');
        await route(true);
      });
      break;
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
  const n = state.unread;
  const p = (state.incoming || []).filter(o => o.status === 'PENDING').length;
  $('#nb').textContent = n; $('#nb').hidden = !n;
  $('#rb').textContent = p; $('#rb').hidden = !p;
}

async function route(keep) {
  const version = ++revision;
  clearTimeout(searchTimer);
  closeModal();
  pending = null;
  const [raw, arg] = (location.hash.slice(1) || 'home').split('/');
  const name = Object.hasOwn(views,raw) ? raw : 'home';
  const fn = views[name];
  const tab = { item: 'home', favs: 'me', admin: 'me', settings: 'me', contact: 'me', login: 'me' }[name] || (views[name] ? name : 'home');
  document.querySelectorAll('.main-nav a').forEach(a => a.classList.toggle('on', a.dataset.r === tab));
  $('#back').hidden = !(['item', 'favs', 'admin', 'settings', 'contact', 'login'].includes(name) || (name === 'add' && arg));
  closeMenu();
  $('#hero').innerHTML = '';
  $('#pageHead').hidden = !views[name] || name === 'home';
  view.innerHTML = '<p class="empty" role="status">جارٍ التحميل…</p>';
  try {
    const next = await snapshot(name,arg);
    if (version !== revision) return;
    state = next;
    fn(arg);
    badge();
    drawAuth();
    if (!keep) window.scrollTo(0,0);
  } catch (error) {
    if (version !== revision) return;
    view.innerHTML = '<div class="empty" role="alert">'+esc(error.message)+
      '<br><button class="btn" data-act="retry">إعادة المحاولة</button>'+
      (token ? '<button class="btn ghost" data-act="logout">خروج</button>' : '')+'</div>';
  }
}
window.addEventListener('hashchange', () => route());
applyTheme(document.documentElement.dataset.theme || 'olive');
route();
