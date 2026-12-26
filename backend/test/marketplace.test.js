import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { MongoClient } from 'mongodb';

Object.assign(process.env, {
  JWT_SECRET: 'test-only'.repeat(5), POSTGRES_URL: 'postgres://localhost/test',
  MONGODB_URI: 'mongodb://localhost', EMAIL_USER: '', EMAIL_PASS: '',
});
const { createApp } = await import('../src/app.js');
const { pool, connectMongo } = await import('../src/db.js');

test('marketplace API with isolated PostgreSQL and stubbed notifications', async t => {
  const db = new PGlite({ extensions: { pg_trgm } });
  t.after(() => db.close());
  for (const file of ['schema.sql','migrations/001_learning_materials.sql','migrations/002_after_api_update.sql']) {
    await db.exec(await readFile(new URL('../../docs/database/' + file, import.meta.url), 'utf8'));
  }
  const query = async (sql, params) => {
    const { rows, affectedRows } = await db.query(sql, params);
    return { rows, rowCount: rows.length || affectedRows };
  };
  t.mock.method(pool, 'query', query);
  t.mock.method(pool, 'connect', async () => ({ query, release() {} }));
  const notices = [];
  const messages = [];
  const support = {
    createIndex() {},
    insertOne(doc) {
      const insertedId = String(messages.length + 1).padStart(24, '0');
      messages.push({ ...doc, _id: insertedId });
      return { insertedId };
    },
    updateOne(filter, update) {
      const row = messages.find(m => Object.entries(filter).every(([k,v]) => String(m[k]) === String(v)));
      if (row) Object.assign(row, update.$set);
      return { matchedCount: row ? 1 : 0 };
    },
    find(filter) {
      const rows = messages.filter(m => Object.keys(filter).every(k => m[k] === filter[k]));
      return { sort() { return this; }, skip() { return this; }, limit() { return this; }, toArray() { return rows; } };
    },
  };
  t.mock.method(MongoClient.prototype, 'connect', async () => {});
  t.mock.method(MongoClient.prototype, 'db', () => ({
    collection: name => name === 'support_messages' ? support : ({ createIndex() {}, countDocuments() { return 0; }, insertOne(doc) { notices.push(doc); } }),
  }));
  await connectMongo();
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const request = async (method, path, token, data, expected = 200) => {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    const form = data instanceof FormData;
    if (!form && data) headers['Content-Type'] = 'application/json';
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
      method, headers, body: form ? data : JSON.stringify(data),
    });
    const out = res.status === 204 ? null : await res.json();
    assert.equal(res.status, expected, method + ' ' + path + ' ' + res.status + ' ' + (out?.message ?? ''));
    return out;
  };
  const seed = await readFile(new URL('../../docs/database/seed_reference.sql', import.meta.url), 'utf8');
  await db.exec(seed);
  await db.exec(seed);
  const courses = await request('GET','/ref/courses');
  assert.equal(courses.length, 15);
  const course = courses.find(c => c.courseCode === 'SDEV 3308');
  assert.equal(course.courseName, 'أطر تطوير البرمجيات');
  const subset = await request('GET','/ref/courses?universityId='+course.universityId+'&majorId='+course.majorId);
  assert.equal(subset.length, 3);
  assert.ok(subset.every(c => c.majorId === course.majorId && c.universityId === course.universityId));
  await request('GET','/ref/courses?majorId=abc',null,undefined,400);
  const password = 'test-password';
  const signup = n => ({ studentNumber:'00000'+n, fullName:'Student '+n, email:n+'@example.test', password });
  const users = [];
  for (const n of [1,2,3,4]) users.push(await request('POST','/auth/register',null,signup(n),201));
  const [owner, reader, other] = users.map(u => u.token);
  await request('POST','/auth/register',null,{...signup(5),studentNumber:'000001'},409);
  await request('POST','/auth/login',null,{ studentNumber:'000001',password });
  await request('POST','/auth/login',null,{ email:signup(1).email,password },401);
  await db.query("UPDATE users SET role='ADMIN' WHERE id=4");
  const { token: admin } = await request('POST','/auth/login',null,{email:signup(4).email,password});
  await request('GET','/admin/dashboard',reader,undefined,403);
  const cats = await request('GET','/ref/categories');
  const book = { title:'Calculus', categoryId:cats.find(c=>c.name==='Books').id,
    doctorName:'Sam', condition:'GOOD', offerType:'BORROW', loanPeriod:'WEEK' };
  await request('POST','/products',owner,{...book,offerType:'SALE'},400);
  await request('POST','/products',owner,{...book,price:5},400);
  const { id } = await request('POST','/products',owner,book,201);
  const visibility = '/products/'+id+'/visibility';
  await request('PATCH',visibility,reader,{hidden:true},403);
  await request('PATCH',visibility,admin,{hidden:true});
  await request('GET','/products/'+id,null,undefined,404);
  await request('GET','/products?availability=staff',reader,undefined,403);
  assert.equal((await request('GET','/products?availability=all')).totalElements,0);
  assert.equal((await request('GET','/products?availability=staff',admin)).content[0].status,'HIDDEN');
  await request('PATCH',visibility,admin,{hidden:false});
  assert.equal((await request('GET','/products?doctor=Sam',owner)).totalElements,1);
  assert.equal((await request('GET','/products?doctor=Different&sort=new')).totalElements,0);
  const profile = await request('GET','/me',owner);
  assert.equal(profile.studentNumber,'000001');
  assert.equal(profile.passwordHash,undefined);
  await request('GET','/me','bad-token',undefined,401);
  await request('PUT','/products/'+id,other,book,403);
  await request('PUT','/products/'+id,owner,{...book,pickupPlace:'Library'});
  for (const sort of ['rel','new']) {
    const found = await request('GET','/products?q=Sam&sort='+sort);
    assert.equal(found.content[0].pickupPlace,'Library');
  }
  await request('PUT','/favorites/'+id,reader,undefined,204);
  await request('PUT','/favorites/'+id,reader,undefined,204);
  assert.equal((await request('GET','/favorites',reader)).length,1);
  assert.equal((await request('GET','/favorites',other)).length,0);
  await request('DELETE','/favorites/'+id,reader,undefined,204);
  assert.equal((await request('GET','/favorites',reader)).length,0);
  const prefs = { categoryIds:[book.categoryId,book.categoryId], emailNotifications:false, preferredCity:'Gaza' };
  await request('PUT','/preferences',reader,prefs);
  await request('PUT','/preferences',reader,{categoryIds:[999999]},409);
  const saved = await request('GET','/preferences',reader);
  assert.deepEqual(saved.categoryIds,[book.categoryId]);
  assert.equal(saved.emailNotifications,false);
  assert.equal(saved.preferredCity,'Gaza');
  await request('GET','/notifications?size=-1',reader,undefined,400);
  await request('POST','/notifications/invalid/read',reader,undefined,400);
  await request('PATCH','/admin/users/4',admin,{active:false},400);
  assert.equal((await request('GET','/admin/users',admin)).length,4);
  const borrow = { productId:id,orderType:'BORROW' };
  await request('POST','/orders',owner,borrow,400);
  const first = await request('POST','/orders',reader,borrow,201);
  await request('POST','/orders',reader,borrow,409);
  await request('POST','/orders',other,borrow,201);
  const change = (order,status,who=owner,code=200) =>
    request('PATCH','/orders/'+order.id+'/status',who,{status},code);
  await change(first,'ACCEPTED',reader,403);
  await change(first,'ACCEPTED');
  assert.equal((await request('GET','/orders/mine',other))[0].status,'REJECTED');
  assert.equal((await request('GET','/orders/incoming',owner)).length,2);
  const reportData = { productId:id, reason:'FAKE' };
  const report = await request('POST','/reports',reader,reportData,201);
  await request('POST','/reports',reader,reportData,409);
  await request('GET','/moderation/reports',reader,undefined,403);
  const review = () => request('GET','/moderation/reports?status=pending',admin);
  const decision = { status:'ACTION_TAKEN', hideProduct:true };
  await request('PATCH','/moderation/reports/'+report.id,admin,decision,409);
  assert.equal((await review())[0].status,'PENDING');
  await change(first,'COMPLETED');
  await request('DELETE','/products/'+id,owner,undefined,409);
  await change(first,'RETURNED');
  assert.equal((await request('GET','/products/'+id)).status,'AVAILABLE');
  const cancelled = await request('POST','/orders',reader,borrow,201);
  await change(cancelled,'ACCEPTED');
  await change(cancelled,'CANCELLED',reader);
  const declined = await request('POST','/orders',reader,borrow,201);
  await change(declined,'REJECTED');
  await request('PATCH','/moderation/reports/'+report.id,admin,decision);
  assert.equal((await review()).length,0);
  await request('GET','/products/'+id,null,undefined,404);
  await request('PUT','/favorites/'+id,reader,undefined,404);
  const slide = { categoryId:cats.find(c=>c.name==='Slides').id, title:'Science', doctorName:'Maya',
    materialFormat:'DIGITAL', offerType:'EXCHANGE', exchangeWant:'Biology' };
  await request('POST','/products',owner,{...slide,condition:'GOOD'},400);
  const item = await request('POST','/products',owner,slide,201);
  const swap = { productId:item.id, orderType:'EXCHANGE' };
  await request('POST','/orders',reader,swap,400);
  const offer = await request('POST','/orders',reader,{...swap,exchangeOfferText:'Biology'},201);
  await change(offer,'ACCEPTED');
  await change(offer,'COMPLETED');
  assert.equal((await request('GET','/products/'+item.id)).status,'EXCHANGED');
  assert.ok(notices.some(n=>n.type==='NEW_ORDER'));
  const form = new FormData();
  form.set('file',new Blob(['title,doctorName\nMath,Mary\nMath,Mary\n']), 'books.csv');
  const upload = action => request('POST','/admin/import/books/'+action,admin,form);
  assert.equal((await upload('preview')).validRows,1);
  assert.equal((await db.query('SELECT * FROM import_jobs')).rows.length,0);
  const imported = await upload('confirm');
  assert.equal(imported.status,'COMPLETED');
  assert.equal((await upload('preview')).validRows,0);
  const job = (await db.query('SELECT * FROM import_jobs')).rows[0];
  assert.equal(job.success_rows,1);
  assert.equal(job.failed_rows,1);
  await request('GET','/admin/dashboard',admin);
  await request('POST','/support',reader,{to:'admin',kind:'Technical',text:'Please check this page'},201);
  await request('GET','/support/inbox',reader,undefined,403);
  assert.equal((await request('GET','/support/mine',other)).length,0);
  await request('PATCH','/admin/users/3',admin,{role:'MODERATOR'});
  assert.equal((await request('GET','/support/inbox',other)).length,0);
  assert.equal((await request('GET','/support/inbox',admin)).length,1);
  const resolve = '/support/000000000000000000000001/resolve';
  await request('PATCH',resolve,other,{reply:'Denied'},404);
  await request('PATCH',resolve,admin,{reply:'Fixed'},204);
  await request('PATCH',resolve,admin,{},404);
  assert.equal((await request('GET','/support/mine',reader))[0].reply,'Fixed');
  await request('PATCH','/admin/users/2',admin,{active:false});
  await request('GET','/me',reader,undefined,403);

  await t.test('frontend registers, publishes, restores a session and signs out via Express', async t => {
    const { JSDOM } = await import('jsdom');
    const base = 'http://127.0.0.1:'+server.address().port;
    const open = (page, session) => JSDOM.fromURL(base+'/#'+page, {
      runScripts:'dangerously', resources:'usable',
      beforeParse(w) {
        if (session) w.sessionStorage.setItem('unimarket.session',session);
        w.fetch = (path,options) => fetch(new URL(path,base),options);
        w.scrollTo = () => {};
        w.AbortSignal = AbortSignal;
      },
    });
    let w = (await open('login/student')).window;
    t.after(() => w.close());
    const find = s => w.document.querySelector(s);
    async function wait(s) {
      for (let i=0;i<300;i++) {
        if (find(s)) return find(s);
        await new Promise(r=>setTimeout(r,30));
      }
      assert.fail(s+' '+find('#view').textContent.slice(0,350)+' '+find('#notice')?.textContent);
    }
    (await wait('[data-up="1"]')).click();
    const input = (name,value) => { find('[name="'+name+'"]').value=value; };
    assert.equal(find('[name=universityId]').options.length,4);
    assert.equal(find('[name=majorId]').options.length,7);
    input('universityId',String(course.universityId));
    input('majorId',String(course.majorId));
    input('name','UI Student');
    input('uid','090909');
    input('signupEmail','ui@example.test');
    input('pass','ui-test-password');
    find('#send').click();
    await wait('#list .ad');
    assert.equal(find('.h-user').textContent,'UI Student');
    assert.ok(w.sessionStorage.getItem('unimarket.session'));
    assert.equal(w.localStorage.length,1);
    find('#list .heart').click();
    await wait('#list .heart.on');
    w.location.hash = 'add';
    await wait('#cat');
    assert.equal(find('[name=uni]').value,String(course.universityId));
    assert.equal(find('[name=major]').value,String(course.majorId));
    assert.equal(find('[name=course]').options.length,4);
    input('course',String(course.id));
    input('title','UI Book');
    input('doctor','Demo Instructor');
    find('#f button[type=submit]').click();
    await wait('.detail .facts');
    assert.equal(find('.detail h2').textContent,'UI Book');
    assert.ok(find('.facts').textContent.includes(course.courseName));
    const savedBook = (await db.query("SELECT university_id, major_id, course_code FROM products WHERE title='UI Book'")).rows[0];
    assert.equal(savedBook.university_id,course.universityId);
    assert.equal(savedBook.major_id,course.majorId);
    assert.equal(savedBook.course_code,course.courseCode);
    w.location.hash = 'me';
    (await wait('#view [data-act=logout]')).click();
    await wait('.h-login');
    assert.equal(w.sessionStorage.getItem('unimarket.session'),null);
    await wait('#list .ad');
    w.location.hash = 'login/student';
    await wait('#send');
    input('uid','090909');
    input('pass','ui-test-password');
    find('#send').click();
    await wait('#list .ad');
    assert.equal(find('.h-user').textContent,'UI Student');
    const session = w.sessionStorage.getItem('unimarket.session');
    w.close();
    w = (await open('favs',session)).window;
    await wait('#view .heart.on');
    assert.equal(find('.h-user').textContent,'UI Student');
    find('#view [data-act=req]').click();
    await wait('#view [data-act=cancel]');
    w.location.hash = 'reqs';
    (await wait('#view [data-act=cancel]')).click();
    await wait('#view .cancelled');
    w.location.hash = 'settings';
    await wait('#pf');
    input('city','Gaza');
    find('#pf button[type=submit]').click();
    for (let i=0;i<300 && find('#pf')?.dataset.busy;i++) await new Promise(r=>setTimeout(r,20));
    await wait('#pf');
    assert.equal(find('[name=city]').value,'Gaza');
    w.close();
    w = (await open('me','expired')).window;
    await wait('.roles');
    assert.equal(w.sessionStorage.getItem('unimarket.session'),null);
    assert.equal(find('.h-user'),null);
    w.close();
    w = (await open('admin',admin)).window;
    await wait('#panel .stats');
    find('[data-t=users]').click();
    await wait('[data-act=active]');
    find('[data-t=ads]').click();
    await wait('[data-act=show]');
  });
});
