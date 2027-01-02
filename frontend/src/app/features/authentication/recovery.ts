import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { View } from '../../core/store';
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  template: `<form class="form" id="f" [formGroup]="form" (ngSubmit)="submit()">
      @if (token) {
        <label
          >كلمة المرور الجديدة<input
            name="pass"
            formControlName="pass"
            type="password"
            autocomplete="new-password" /></label
        ><label
          >تأكيد كلمة المرور<input
            name="again"
            formControlName="again"
            type="password"
            autocomplete="new-password"
        /></label>
      } @else {
        <p class="note">أدخل بريدك المسجل لنرسل لك رابط إعادة التعيين.</p>
        <label
          >البريد الإلكتروني<input
            name="email"
            type="email"
            dir="ltr"
            autocomplete="email"
            formControlName="email"
        /></label>
      }
      <p class="err">{{ error() }}</p>
      <p class="note" role="status">{{ ok() }}</p>
      <button class="btn solid" type="submit" [disabled]="busy()">
        {{ token ? 'حفظ' : 'إرسال الرابط' }}
      </button>
    </form>
    <p class="count">
      <a class="lnk" [routerLink]="token ? '/forgot' : '/me'">{{
        token ? 'طلب رابط جديد' : 'العودة لتسجيل الدخول'
      }}</a>
    </p>`,
})
export default class Recovery extends View {
  token = this.route.snapshot.params['token'];
  ok = signal('');
  form = inject(FormBuilder).nonNullable.group({ pass: '', again: '', email: ['', Validators.email] });
  submit() {
    void this.run(async () => {
      const { pass, again, email } = this.form.getRawValue();
      if (this.token) {
        if (pass.length < 8 || pass !== again) throw Error('كلمتان متطابقتان من 8 أحرف على الأقل');
        await this.s.api('/auth/reset-password', 'POST', { token: this.token, password: pass });
        this.s.session(null);
        this.s.toast('تم تغيير كلمة المرور، سجّل الدخول');
        this.go('me');
      } else {
        if (!email || this.form.invalid) throw Error('تحقق من البريد الإلكتروني');
        this.ok.set(
          (await this.s.api<{ message: string }>('/auth/forgot-password', 'POST', { email: email.trim() }))
            .message,
        );
      }
    });
  }
}
