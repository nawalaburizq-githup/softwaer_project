import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { MongoClient } from 'mongodb';

Object.assign(process.env, {
  JWT_SECRET: 'test-only'.repeat(5), POSTGRES_URL: 'postgres://localhost/test',
  MONGODB_URI: 'mongodb://localhost', EMAIL_USER: '', EMAIL_PASS: '', GOOGLE_CLIENT_ID: '',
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
    collection(name) {
      if (name === 'support_messages') return support;
      return {
        createIndex() {},
        countDocuments() { return 0; },
        insertOne(doc) { notices.push(doc); },
        find() {
          return {
            sort() { return this; },
            skip() { return this; },
            limit() { return this; },
            toArray() { return []; }
          };
        },
      };
    },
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
  const contact = (order, token, status = 200) =>
    request('GET','/orders/'+order.id+'/contact',token,undefined,status);
  const phone = (token, value, status = 200) => request('PATCH','/me/phone',token,{phone:value},status);
  await phone(null,'+970591234567',401);
  await phone(reader,'0599999999',400);
  await phone(reader,'https://wa.me/123',400);
  assert.equal((await phone(owner,'+970 59-123-4567')).whatsappPhone,'+970591234567');
  assert.equal((await request('GET','/me',owner)).whatsappPhone,'+970591234567');
  assert.ok(!JSON.stringify(await request('GET','/products/'+id,reader)).includes('591234567'));
  const borrow = { productId:id,orderType:'BORROW' };
  await request('POST','/orders',owner,borrow,400);
  const first = await request('POST','/orders',reader,borrow,201);
  await request('POST','/orders',reader,borrow,409);
  await request('POST','/orders',other,borrow,201);
  const change = (order,status,who=owner,code=200) =>
    request('PATCH','/orders/'+order.id+'/status',who,{status},code);
  await contact(first,null,401);
  await contact(first,reader,403);
  await change(first,'ACCEPTED',reader,403);
  await change(first,'ACCEPTED');
  await contact(first,admin,403);
  await contact(first,other,403);
  await contact(first,owner,404);
  await db.query("UPDATE users SET phone='+972501111111' WHERE id=2");
  await contact(first,owner,404);
  await phone(reader,'00972501234567');
  assert.deepEqual(await contact(first,owner),{phone:'+972501234567'});
  assert.deepEqual(await contact(first,reader),{phone:'+970591234567'});
  assert.ok(!JSON.stringify(await request('GET','/orders/incoming',owner)).includes('501234567'));
  await phone(reader,null);
  await contact(first,owner,404);
  await phone(reader,'+972501234567');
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
  await contact(first,reader);
  await request('DELETE','/products/'+id,owner,undefined,409);
  await change(first,'RETURNED');
  await contact(first,reader,403);
  assert.equal((await request('GET','/products/'+id)).status,'AVAILABLE');
  const cancelled = await request('POST','/orders',reader,borrow,201);
  await change(cancelled,'ACCEPTED');
  await change(cancelled,'CANCELLED',reader);
  await contact(cancelled,owner,403);
  const declined = await request('POST','/orders',reader,borrow,201);
  await change(declined,'REJECTED');
  await contact(declined,reader,403);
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
  await contact(offer,reader);
  await change(offer,'COMPLETED');
  await contact(offer,reader,403);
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

  await t.test('Angular marketplace through Express and Chromium', async t => {
    const { exercise } = await import('../../frontend/test/marketplace.mjs');
    await exercise(t, { base: 'http://127.0.0.1:' + server.address().port, course, db, admin, owner, other });
  });
});
