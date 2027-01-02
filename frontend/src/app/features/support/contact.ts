import { Component, signal, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { View } from '../../core/store';
import { Message } from '../../core/models';
@Component({
  imports: [ReactiveFormsModule],
  template: ` <p class="intro-box">
      {{
        mod
          ? 'تواصل مع المشرف للإبلاغ عن إعلان أو مستخدم مخالف، أو لإرسال ملاحظة على المحتوى.'
          : 'تواصل مع مدير النظام للمشاكل التقنية مثل أعطال الصفحات أو تسجيل الدخول أو وصول الإشعارات.'
      }}
    </p>
    <form class="form" id="cf" [formGroup]="form" (ngSubmit)="submit()">
      <label
        >نوع الرسالة<select name="kind" formControlName="kind">
          @for (x of kinds; track x) {
            <option>{{ x }}</option>
          }
        </select></label
      >
      @if (mod) {
        <label
          >الإعلان أو المستخدم المقصود (اختياري)<input name="ref" maxlength="80" formControlName="ref"
        /></label>
      }
      <label>الرسالة<textarea name="text" rows="4" maxlength="400" formControlName="text"></textarea></label>
      <p class="err">{{ error() }}</p>
      <button class="btn solid" type="submit" [disabled]="busy()">إرسال</button>
    </form>
    <h3 class="sec">رسائلي السابقة</h3>
    <ul class="list">
      @for (m of sent(); track m.id) {
        <li class="row note-row">
          <div class="info">
            <p class="meta">{{ m.kind }} - {{ m.status === 'open' ? 'قيد المراجعة' : 'تمت المعالجة' }}</p>
            <p>{{ m.text }}</p>
            @if (m.reply) {
              <p>الرد • {{ m.reply }}</p>
            }
            <p class="note">{{ date(m.createdAt) }}</p>
          </div>
        </li>
      } @empty {
        <li class="empty">لا توجد رسائل سابقة</li>
      }
    </ul>`,
})
export default class Contact extends View {
  mod = this.route.snapshot.params['to'] !== 'admin';
  to = this.mod ? 'mod' : 'admin';
  kinds = this.mod
    ? ['بلاغ عن إعلان', 'بلاغ عن مستخدم', 'ملاحظة على المحتوى']
    : ['مشكلة في تسجيل الدخول', 'خلل في إحدى الصفحات', 'إشعارات لا تصل', 'مشكلة أخرى'];
  form = inject(FormBuilder).nonNullable.group({ text: '', kind: this.kinds[0], ref: '' });
  sent = signal<Message[]>([]);
  constructor() {
    super();
    void this.run(() => this.load());
  }
  async load() {
    this.sent.set((await this.s.pages<Message>('/support/mine')).filter((m) => m.to === this.to));
  }
  submit() {
    void this.run(async () => {
      const d = this.form.getRawValue();
      if (d.text.trim().length < 10) throw Error('اشرح الموضوع في 10 أحرف على الأقل');
      await this.s.api('/support', 'POST', { ...d, to: this.to, ref: this.mod ? d.ref : undefined });
      this.form.reset();
      this.s.toast('تم إرسال رسالتك');
      await this.load();
    });
  }
}
