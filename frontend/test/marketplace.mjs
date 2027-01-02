import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
export async function exercise(t, { base, course, db, admin, owner, other }) {
  const edge =
    process.platform === 'win32' &&
    existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
  const browser = await chromium.launch({ channel: edge ? 'msedge' : undefined, headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) console.error(m.text());
  });
  page.setDefaultTimeout(18000);
  const el = (s) => page.locator(s).first();
  const wait = (s) => el(s).waitFor();
  const click = (s) => el(s).click();
  const input = (k, v) => el('[name=' + k + ']').fill(v);
  const select = (k, v) => el('[name=' + k + ']').selectOption(String(v));
  const go = async (hash) => {
    await page.goto(base + '/#' + hash);
  };
  const session = () => page.evaluate(() => sessionStorage.getItem('unimarket.session'));
  const switchUser = async (token, hash) => {
    await page.evaluate((token) => sessionStorage.setItem('unimarket.session', token), token);
    await page.goto('about:blank');
    await go(hash);
  };
  const button = (text) => page.getByRole('button', { name: text, exact: true }).first().click();
  try {
    await go('reset/test-link');
    await wait('[name=again]');
    await go('forgot');
    await wait('[name=email]');
    await go('login/student');
    await click('[data-up="1"]');
    assert.equal(await page.locator('[name=universityId] option').count(), 4);
    assert.equal(await page.locator('[name=majorId] option').count(), 7);
    await select('universityId', course.universityId);
    await select('majorId', course.majorId);
    await input('name', 'UI Student');
    await input('uid', '090909');
    await input('signupEmail', 'ui@example.test');
    await input('whatsappPhone', '+970591234000');
    await input('pass', 'ui-test-password');
    await click('#send');
    await wait('#list .ad');
    assert.equal(await el('.h-user').textContent(), 'UI Student');
    assert.ok(await session());
    assert.equal(await page.evaluate(() => localStorage.length), 1);
    await click('#list .heart');
    await wait('#list .heart.on');
    await go('add');
    await wait('#cat');
    assert.equal(await el('[name=uni]').inputValue(), String(course.universityId));
    assert.equal(await el('[name=major]').inputValue(), String(course.majorId));
    assert.equal(await page.locator('[name=course] option').count(), 4);
    await select('course', course.id);
    await input('title', 'UI Book');
    await input('doctor', 'Demo Instructor');
    await click('#f button[type=submit]');
    await wait('.detail .facts');
    assert.equal(await el('.detail h2').textContent(), 'UI Book');
    assert.ok((await el('.facts').textContent()).includes(course.courseName));
    const saved = (
      await db.query("SELECT id, university_id, major_id, course_code FROM products WHERE title='UI Book'")
    ).rows[0];
    assert.equal(saved.university_id, course.universityId);
    assert.equal(saved.major_id, course.majorId);
    assert.equal(saved.course_code, course.courseCode);
    await go('me');
    await click('#view [data-act=logout]');
    await wait('.h-login');
    assert.equal(await session(), null);
    await wait('#list .ad');
    await go('login/student');
    await input('uid', '090909');
    await input('pass', 'ui-test-password');
    await click('#send');
    await wait('#list .ad');
    assert.equal(await el('.h-user').textContent(), 'UI Student');
    const student = await session();
    await switchUser(student, 'favs');
    await wait('#view .heart.on');
    assert.equal(await el('.h-user').textContent(), 'UI Student');
    await click('#view [data-act=req]');
    await wait('#view [data-act=cancel]');
    await go('reqs');
    await click('#view [data-act=cancel]');
    await wait('#view .cancelled');
    await go('settings');
    assert.equal(await el('[name=whatsappPhone]').inputValue(), '+970591234000');
    await input('whatsappPhone', '+970591234567');
    await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/me/phone') && r.status() === 200),
      button('حفظ رقم واتساب'),
    ]);
    await input('city', 'Gaza');
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith('/preferences') && r.request().method() === 'PUT' && r.ok(),
      ),
      click('#pf button[type=submit]'),
    ]);
    await page.reload();
    await wait('#pf');
    assert.equal(await el('[name=city]').inputValue(), 'Gaza');
    await page.setViewportSize({ width: 360, height: 800 });
    await go('home');
    await wait('#list .ad');
    await el('#q').fill('UI Book');
    await wait('#list .ad:has-text("UI Book")');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await click('#menu');
    await wait('#drawer.open');
    await page.keyboard.press('Escape');
    await go('contact/mod');
    await input('text', 'Integration test for support');
    await click('#cf button');
    await wait('.note-row:has-text("Integration test")');
    await go('notes');
    await wait('.list');
    await go('admin');
    await wait('.profile');
    assert.equal(await page.locator('#panel').count(), 0);
    await switchUser(other, 'item/' + saved.id);
    await click('[data-act=req]');
    await wait('[data-act=cancel]');
    await switchUser(student, 'reqs');
    assert.equal(await page.locator('.whatsapp').count(), 0);
    await button('قبول');
    await wait('.whatsapp');
    await switchUser(other,'reqs');
    await page.route('https://wa.me/**', route => route.fulfill({ status: 204 }));
    const [outgoing] = await Promise.all([
      page.waitForRequest('https://wa.me/**'),
      click('.whatsapp'),
    ]);
    const destination = new URL(outgoing.url());
    assert.equal(destination.pathname, '/970591234567');
    assert.ok(destination.searchParams.get('text').includes('UI Book'));
    await switchUser(student,'reqs');
    await button('تم التسليم');
    await wait('.done');
    await wait('.whatsapp');
    await button('تم الإرجاع');
    await wait('.returned');
    assert.equal(await page.locator('.whatsapp').count(), 0);
    await go('item/' + saved.id);
    await click('.acts a');
    await wait('#cat');
    await select('offer', 'EXCHANGE');
    await input('want', 'Physics');
    await click('#f button[type=submit]');
    await wait('.facts:has-text("Physics")');
    await switchUser(owner, 'item/' + saved.id);
    await click('.rep summary');
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/reports') && r.status() === 201),
      click('#rf button'),
    ]);
    await click('[data-act=req]');
    await input('msg', 'Physics notes');
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/orders') && r.status() === 201),
      button('إرسال الاقتراح'),
    ]);
    await wait('[data-act=cancel]');
    await click('[data-act=cancel]');
    await wait('[data-act=req]');
    await switchUser(student, 'item/' + saved.id);
    page.once('dialog', (d) => d.accept());
    await click('[data-act=del]');
    await wait('.profile');
    await switchUser('expired', 'me');
    await wait('.roles');
    assert.equal(await session(), null);
    assert.equal(await page.locator('.h-user').count(), 0);
    await switchUser(admin, 'admin');
    await wait('#panel .stats');
    await click('[data-t=users]');
    await wait('[data-act=active]');
    await click('[data-t=ads]');
    await wait('[data-act=show]');
    await click('[data-t=msgs]');
    await wait('#panel .row:has-text("Integration test for support")');
    await click('[data-t=imp]');
    await el('#csv').fill('Geography,Professor Geo');
    await button('فحص البيانات');
    await wait('#sum button');
    await click('#sum button');
    await wait('#notice:has-text("تم استيراد")');

    await switchUser(other, 'admin');
    await wait('[data-t=reps]');
    assert.equal(await page.locator('[data-t=users]').count(), 0);
    await click('[data-t=reps]');
    await wait('um-reports .list');
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(page.url(), (await page.locator('body').innerText()).slice(0, 800));
    throw e;
  }
}
