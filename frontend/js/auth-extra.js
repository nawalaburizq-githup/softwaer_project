// Adds Google sign-in, forgot/reset password pages. Loaded after app.js.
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
      ${student ? `<div class="form"><div id="gbtn"></div></div>` : ''}`);
    if (!student) return;
    setupGoogle($('#gbtn'));
  };

  async function setupGoogle(box) {
    try {
      const { googleClientId } = await api('/auth/config');
      if (!box.isConnected) return;
      if (!googleClientId) {
        box.textContent = 'تسجيل الدخول باستخدام Google غير مفعّل حاليًا.';
        return;
      }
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
          if (!box.isConnected) return;
          try {
            const result = await api('/auth/google', 'POST', { credential });
            if (!box.isConnected) return;
            if (!result.needsStudentNumber) return signIn(result.token);
            box.innerHTML = `<form class="form">
              <p class="note">لإكمال التسجيل باستخدام Google، أدخل رقمك الجامعي مرة واحدة.</p>
              <label>الرقم الجامعي<input name="studentNumber" inputmode="numeric" dir="ltr" required pattern="[0-9]{6,10}" maxlength="10" placeholder="من 6 إلى 10 أرقام"></label>
              <p class="err" role="alert"></p>
              <button class="btn solid" type="submit">إكمال التسجيل</button>
            </form>`;
            const form = box.querySelector('form');
            form.elements.studentNumber.focus();
            form.onsubmit = e => {
              e.preventDefault();
              run(form, async () => {
                const studentNumber = form.elements.studentNumber.value.trim();
                const session = await api('/auth/google', 'POST', { credential, studentNumber });
                if (box.isConnected) signIn(session.token);
              });
            };
          }
          catch (e) { toast(e.message, true); }
        }
      });
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', width: 280, locale: 'ar' });
    } catch { box.textContent = 'تعذر تحميل تسجيل الدخول باستخدام Google. أعد تحميل الصفحة.'; }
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
