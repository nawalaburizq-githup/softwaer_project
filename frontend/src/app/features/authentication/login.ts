import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { WhatsAppField, normalizePhone } from '../../shared/whatsapp';
import { View } from '../../core/store';
import { User, login } from '../../core/models';
interface Session {
  token: string;
  user: User;
}
interface GoogleId {
  initialize(config: { client_id: string; callback: (data: { credential: string }) => void }): void;
  renderButton(box: HTMLElement, options: object): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}
@Component({ imports: [ReactiveFormsModule, RouterLink, WhatsAppField], templateUrl: './login.html' })
export default class Login extends View {
  role = login.find((x) => x.path === this.route.snapshot.params['role']) || login[0];
  student = this.role.path === 'student';
  up = false;
  fb = inject(FormBuilder).nonNullable;
  form = this.fb.group({
    name: '',
    whatsappPhone: '',
    universityId: '',
    majorId: '',
    signupEmail: ['', Validators.email],
    uid: '',
    email: ['', Validators.email],
    pass: ['', Validators.required],
  });
  number = this.fb.control('', Validators.pattern(/^[0-9]{6,10}$/));
  googleInfo = signal('');
  credential = signal('');
  @ViewChild('box') box?: ElementRef<HTMLDivElement>;
  finish(token: string) {
    if (this.destroy.destroyed) return;
    this.s.session(token);
    this.go(this.student ? 'home' : 'admin');
  }
  submit() {
    void this.run(async () => {
      const d = this.form.getRawValue();
      if (
        !d.pass ||
        (this.student && !/^\d{6,10}$/.test(d.uid.trim())) ||
        (!this.student && (!d.email || this.form.controls.email.invalid))
      )
        throw Error('تحقق من بيانات الدخول');
      if (
        this.up &&
        (!d.signupEmail ||
          this.form.controls.signupEmail.invalid ||
          d.name.trim().length < 2 ||
          d.pass.length < 8)
      )
        throw Error('أدخل الاسم والبريد وكلمة مرور من 8 أحرف على الأقل');
      const body = {
        password: d.pass,
        ...(this.student ? { studentNumber: d.uid.trim() } : { email: d.email.trim() }),
        ...(this.up
          ? {
              fullName: d.name.trim(),
              whatsappPhone: normalizePhone(d.whatsappPhone),
              email: d.signupEmail.trim(),
              universityId: Number(d.universityId) || null,
              majorId: Number(d.majorId) || null,
            }
          : {}),
      };
      const session = await this.s.api<Session>(this.up ? '/auth/register' : '/auth/login', 'POST', body);
      if (session.user.role.toLowerCase() !== this.role.path)
        throw Error('اختر طريقة الدخول المطابقة لدور الحساب');
      this.finish(session.token);
    });
  }
  async ngAfterViewInit() {
    if (!this.student) return;
    try {
      const { googleClientId } = await this.s.api<{ googleClientId: string | null }>('/auth/config');
      if (!googleClientId) return this.googleInfo.set('تسجيل الدخول باستخدام Google غير مفعّل حاليًا.');
      if (!window.google?.accounts)
        await new Promise<void>((ok, fail) => {
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.onload = () => ok();
          script.onerror = fail;
          document.head.append(script);
        });
      if (!this.box || this.destroy.destroyed) return;
      const sdk = window.google!.accounts.id;
      sdk.initialize({ client_id: googleClientId, callback: ({ credential }) => this.google(credential) });
      sdk.renderButton(this.box.nativeElement, { theme: 'outline', size: 'large', width: 280, locale: 'ar' });
    } catch {
      this.googleInfo.set('تعذر تحميل تسجيل الدخول باستخدام Google. أعد تحميل الصفحة.');
    }
  }
  google(credential: string, studentNumber?: string) {
    if (this.destroy.destroyed) return;
    void this.run(async () => {
      if (studentNumber !== undefined && (!studentNumber || this.number.invalid))
        throw Error('أدخل الرقم الجامعي من 6 إلى 10 أرقام');
      const r = await this.s.api<Session | { needsStudentNumber: true }>('/auth/google', 'POST', {
        credential,
        studentNumber,
      });
      if ('needsStudentNumber' in r) this.credential.set(credential);
      else this.finish(r.token);
    });
  }
}
