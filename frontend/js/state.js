// The API owns persistent data. Only the current tab keeps the session token.
const sessionKey = 'unimarket.session';
let token = sessionStorage.getItem(sessionKey);
let revision = 0;
const filters = () => ({ q:'', cat:'', offer:'', sort:'rel', av:'av', page:1, tab:'' });
const S = filters();
const emptyState = () => ({
  user:null, ads:[], orders:[], favorites:[], messages:[], reports:[], users:[], notes:[],
  refs:{}, preferences:{}, dashboard:null, unread:0, names:new Map(), total:0
});
let state = emptyState();
const db = {
  user: () => state.user, ads: () => state.ads, reqs: () => state.orders,
  msgs: () => state.messages, reps: () => state.reports
};

function changeSession(value) {
  revision++;
  token = value;
  if (value) sessionStorage.setItem(sessionKey, value);
  else sessionStorage.removeItem(sessionKey);
  state = emptyState();
  Object.assign(S, filters());
  pending = null;
  closeModal();
  closeMenu();
  drawDrawer();
  drawAuth();
  badge();
  view.replaceChildren();
  $('#hero').replaceChildren();
}

async function api(path, method = 'GET', data) {
  const session = token;
  const headers = {};
  if (session) headers.Authorization = 'Bearer ' + session;
  const form = data instanceof FormData;
  if (data && !form) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch('/api' + path, {
      method, headers, body: form ? data : JSON.stringify(data), cache:'no-store',
      signal: AbortSignal.timeout(25000)
    });
  } catch {
    throw new Error('تعذّر الاتصال بالخادم. تحقق من الاتصال وأعد المحاولة.');
  }
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (session !== token) throw new Error('تغيّرت الجلسة');
  if (session && (response.status === 401 || (response.status === 403 && result?.message === 'الحساب غير متاح'))) {
    changeSession(null);
    if (location.hash === '#me') route();
    else location.hash = 'me';
    toast('انتهت الجلسة أو الحساب غير متاح. سجّل الدخول مجددًا.', true);
    throw new Error('انتهت الجلسة');
  }
  if (!response.ok || (response.status !== 204 && !result)) {
    if (response.status >= 500) throw new Error('الخدمة غير متاحة حاليًا. أعد المحاولة لاحقًا.');
    throw new Error(result?.message || 'تعذّر تنفيذ الطلب');
  }
  return result;
}

const categories = { Books:'كتاب', Slides:'سلايدات' };
const offers = { BORROW:'استعارة', EXCHANGE:'تبادل' };
const conditions = { NEW:'جديد', LIKE_NEW:'كالجديد', GOOD:'جيد', FAIR:'مقبول', PRINTED:'مطبوعة', DIGITAL:'ملف إلكتروني' };
const periods = { WEEK:'أسبوع', TWO_WEEKS:'أسبوعان', MONTH:'شهر', SEMESTER:'فصل دراسي', AGREED:'نتفق عليها' };
const reasons = { INAPPROPRIATE:'إعلان مخالف', FAKE:'معلومات غير صحيحة', SPAM:'إعلان مكرر', OTHER:'سبب آخر' };
const code = (map, label) => Object.keys(map).find(k => map[k] === label);
const dateOf = value => new Date(value).toLocaleDateString('ar-EG');
const profile = u => ({ ...u, uid:u.id, name:u.fullName, role:u.role.toLowerCase() });
const lookup = (refs, key, id) => refs[key]?.find(row => row.id === id)?.name || '';
const categoryId = label => state.refs.categories.find(c => categories[c.name] === label)?.id;
function listing(p, target) {
  if (p.ownerName) target.names.set(p.ownerId, p.ownerName);
  return {
    ...p, cat:categories[lookup(target.refs,'categories',p.categoryId)], offer:offers[p.offerType],
    status:({AVAILABLE:'available', HIDDEN:'hidden', RESERVED:'reserved', BORROWED:'done', EXCHANGED:'done'})[p.status],
    major:lookup(target.refs,'majors',p.majorId), uni:lookup(target.refs,'universities',p.universityId),
    doctor:p.doctorName, period:periods[p.loanPeriod], want:p.exchangeWant, place:p.pickupPlace,
    cond:conditions[p.materialFormat || p.condition], desc:p.description
  };
}

function productBody(d, old) {
  const book = d.cat === categories.Books;
  const borrow = d.offer === offers.BORROW;
  const course = state.refs.courses.find(c => c.id === Number(d.course));
  return {
    title:d.title, categoryId:categoryId(d.cat), majorId:Number(d.major) || null,
    universityId:Number(d.uni) || null, doctorName:d.doctor, pickupPlace:d.place,
    description:d.desc, offerType:code(offers,d.offer), loanPeriod:borrow ? code(periods,d.period) : null,
    exchangeWant:borrow ? null : d.want, condition:book ? code(conditions,d.cond) : null,
    materialFormat:book ? null : code(conditions,d.cond), isbn:book ? d.isbn || null : null,
    courseCode:course?.courseCode ?? (d.course === 'legacy' ? old?.courseCode : null),
    courseName:course?.courseName ?? (d.course === 'legacy' ? old?.courseName : null),
    author:book ? old?.author : null, coverImageUrl:book ? old?.coverImageUrl : null
  };
}

async function pages(path, size) {
  const result = [];
  for (let page = 0; ; page++) {
    const rows = await api(path + '?page=' + page + '&size=' + size);
    result.push(...rows);
    if (rows.length < size) return result;
  }
}

// Build a snapshot off-screen. A late response must never replace a newer page.
async function snapshot(name, arg) {
  const next = emptyState();
  const tasks = [];
  const get = (path, apply) => tasks.push(api(path).then(apply));
  const u = token ? profile(await api('/me')) : null;
  next.user = u;
  const staff = u && ['admin','moderator'].includes(u.role);
  if (u) {
    next.names.set(u.uid,u.name);
    get('/orders/incoming', rows => { next.incoming = rows; });
    get('/orders/mine', rows => { next.outgoing = rows; });
    tasks.push(api('/notifications/unread-count').then(n => { next.unread = n.count; })
      .catch(() => { next.unread = null; }));
    if (['home','item','me','favs'].includes(name)) get('/favorites', rows => { next.favorites = rows; });
    if (['settings','add'].includes(name)) get('/preferences', p => { next.preferences = p; });
    if (name === 'me') get('/products/mine', rows => { next.products = rows; });
    if (name === 'notes') tasks.push(pages('/notifications',50).then(rows => { next.notes = rows; }));
    if (name === 'contact') tasks.push(pages('/support/mine',50).then(rows => { next.messages = rows; }));
  }
  if (name === 'login' && !u && !['admin','moderator'].includes(arg)) {
    for (const key of ['universities','majors']) get('/ref/'+key, rows => { next.refs[key] = rows; });
  }
  if (['home','item','me','favs','add','settings','admin'].includes(name)) {
    for (const key of ['categories','universities','majors']) get('/ref/'+key, rows => { next.refs[key] = rows; });
  }
  if (name === 'add' && u) get('/ref/courses', rows => { next.refs.courses = rows; });
  if ((name === 'item' || (name === 'add' && u && arg))) {
    if (!/^\d+$/.test(arg || '')) throw new Error('رقم الإعلان غير صالح');
    get('/products/'+arg, p => { next.products = [p]; });
  }
  if (name === 'admin' && staff) {
    if (u.role !== 'admin' && !['msgs','ads','reps'].includes(S.tab)) S.tab = 'ads';
    const tab = S.tab || (u.role === 'admin' ? 'dash' : 'ads');
    if (tab === 'msgs') tasks.push(pages('/support/inbox',50).then(rows => { next.messages = rows; }));
    if (tab === 'reps') get('/moderation/reports', rows => { next.reports = rows; });
    if (tab === 'ads') tasks.push((async () => {
      next.products = [];
      for (let page=0; ; page++) {
        const data = await api('/products?availability=staff&size=50&page='+page);
        next.products.push(...data.content);
        if (page+1 >= data.totalPages) break;
      }
    })());
    if (u.role === 'admin' && tab === 'dash') get('/admin/dashboard', d => { next.dashboard = d; });
    if (u.role === 'admin' && tab === 'users') get('/admin/users', rows => { next.users = rows.map(profile); });
  }
  await Promise.all(tasks);
  next.ads = (name === 'favs' ? next.favorites : next.products || []).map(p => listing(p,next));
  next.orders = [...(next.incoming || []), ...(next.outgoing || [])].map(o => {
    next.names.set(o.requesterId,o.requesterName);
    next.names.set(o.ownerId,o.ownerName);
    return { ...o, adId:o.productId, by:o.requesterId, date:dateOf(o.createdAt), msg:o.exchangeOfferText,
      status:o.status === 'COMPLETED' ? 'done' : o.status.toLowerCase() };
  });
  return next;
}
