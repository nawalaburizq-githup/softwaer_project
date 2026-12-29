// Adds Google sign-in, email sign-up button, forgot/reset password pages. Loaded after app.js.
(() => {
  const originalLogin = views.login;
  const signIn = token => { changeSession(token); location.hash = 'home'; };

  views.login = function (arg) {
    originalLogin.call(this, arg);
    const form = $('#f');
    if (!form) return;
    const student = !['moderator', 'admin'].includes(arg);
    form.insertAdjacentHTML('afterend', `
      <p class="count"><a class="lnk" href="#forgot">نسيت كلمة المرور؟</a></p>
      ${student ? `<div class="form"><div id="gbtn"></div>
        <button type="button" class="btn solid" id="byEmail">التسجيل بالبريد الإلكتروني</button></div>` : ''}`);
    if (!student) return;
    $('#byEmail').onclick = () => {
      document.querySelector('#mode [data-up="1"]').click();
      form.scrollIntoView({ behavior: 'smooth' });
      form.elements.name.focus();
    };
    setupGoogle($('#gbtn'));
  };

  async function setupGoogle(box) {
    try {
      const { googleClientId } = await api('/auth/config');
      if (!googleClientId || !box.isConnected) return;
      if (!window.google?.accounts) await new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.onload = ok; s.onerror = fail;
        document.head.append(s);
      });
      if (!box.isConnected) return;
      google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try { signIn((await api('/auth/google', 'POST', { credential })).token); }
          catch (e) { toast(e.message, true); }
        }
      });
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', width: 280, locale: 'ar' });
    } catch { /* The email button still works without Google. */ }
  }

  views.forgot = () => {
    setTitle('نسيت كلمة المرور');
    view.innerHTML = `<form class="form" id="f" novalidate>
      <p class="note">أدخل بريدك المسجل لنرسل لك رابط إعادة التعيين.</p>
      <label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="email"></label>
      <p class="err" id="err"></p><p class="note" id="ok" role="status"></p>
      <button class="btn solid" type="submit">إرسال الرابط</button></form>
      <p class="count"><a class="lnk" href="#me">العودة لتسجيل الدخول</a></p>`;
    $('#f').onsubmit = e => {
      e.preventDefault();
      const email = e.target.elements.email.value.trim();
      run(e.target, async () => { $('#ok').textContent = (await api('/auth/forgot-password', 'POST', { email })).message; });
    };
  };

  views.reset = token => {
    setTitle('كلمة مرور جديدة');
    view.innerHTML = `<form class="form" id="f" novalidate>
      <label>كلمة المرور الجديدة<input name="pass" type="password" autocomplete="new-password"></label>
      <label>تأكيد كلمة المرور<input name="again" type="password" autocomplete="new-password"></label>
      <p class="err" id="err"></p>
      <button class="btn solid" type="submit">حفظ</button></form>
      <p class="count"><a class="lnk" href="#forgot">طلب رابط جديد</a></p>`;
    $('#f').onsubmit = e => {
      e.preventDefault();
      const { pass, again } = Object.fromEntries(new FormData(e.target));
      if (pass.length < 8 || pass !== again) { $('#err').textContent = 'كلمتان متطابقتان من 8 أحرف على الأقل'; return; }
      run(e.target, async () => {
        await api('/auth/reset-password', 'POST', { token, password: pass });
        changeSession(null);
        location.hash = 'me';
        toast('تم تغيير كلمة المرور، سجّل الدخول');
      });
    };
  };

  // app.js routed before these pages existed, so route again.
  if (/^#(login|forgot|reset)/.test(location.hash)) route();
})();
