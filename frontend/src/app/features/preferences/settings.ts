import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Theme } from '../../shared/theme';
import { Preferences } from '../../core/models';
import { WhatsAppField, normalizePhone } from '../../shared/whatsapp';
import { View } from '../../core/store';
@Component({
  imports: [WhatsAppField, Theme, ReactiveFormsModule, RouterLink],
  template: ` <h3 class="sec">لون التطبيق</h3>
    <div class="panel-box"><um-theme /></div>
    @if (s.user()) {
      <h3 class="sec">التواصل عبر واتساب</h3>
      <form class="form" [formGroup]="contact" (ngSubmit)="savePhone()">
        <um-whatsapp-field [control]="contact.controls.phone" />
        <div class="acts">
          <button class="btn solid-s" type="submit" [disabled]="busy()">حفظ رقم واتساب</button>
          @if (s.user()?.whatsappPhone) {
            <button class="btn ghost" type="button" [disabled]="busy()" (click)="savePhone(true)">إيقاف المشاركة وحذف الرقم</button>
          }
        </div>
      </form>
      <h3 class="sec">تفضيلاتي</h3>
      @if (ready()) {
        <form class="form" id="pf" [formGroup]="form" (ngSubmit)="save()">
          <label
            >تخصصي المفضل<select name="major" formControlName="major">
              <option value="">بدون</option>
              @for (x of s.majors(); track x.id) {
                <option [value]="x.id">{{ x.name }}</option>
              }
            </select></label
          >
          <label
            >جامعتي المفضلة<select name="uni" formControlName="uni">
              <option value="">بدون</option>
              @for (x of s.universities(); track x.id) {
                <option [value]="x.id">{{ x.name }}</option>
              }
            </select></label
          >
          <label>المدينة<input name="city" maxlength="100" formControlName="city" /></label>
          <label class="chk"
            ><input type="checkbox" name="email" formControlName="email" />إشعارات البريد الإلكتروني</label
          >
          <fieldset>
            <legend>أريد إشعارات عن</legend>
            @for (c of s.categories(); track c.id) {
              <label class="chk"
                ><input
                  #choice
                  type="checkbox"
                  name="notify"
                  [checked]="ids.has(c.id)"
                  (change)="choice.checked ? ids.add(c.id) : ids.delete(c.id)"
                />{{ labels.categories[c.name] }}</label
              >
            }
          </fieldset>
          <button class="btn solid" type="submit" [disabled]="busy()">حفظ التفضيلات</button>
        </form>
      }
    } @else {
      <p class="empty">
        سجّل الدخول لضبط تخصصك وإشعاراتك.<br /><a class="lnk" routerLink="/me">تسجيل الدخول</a>
      </p>
    }`,
})
export default class Settings extends View {
  form = inject(FormBuilder).nonNullable.group({ major: '', uni: '', city: '', email: false });
  ids = new Set<number>();
  ready = signal(false);
  constructor() {
    super();
    if (this.s.user())
      void this.run(async () => {
        const p = await this.s.api<Preferences>('/preferences');
        this.form.patchValue({
          major: String(p.preferredMajorId || ''),
          uni: String(p.preferredUniversityId || ''),
          city: p.preferredCity || '',
          email: !!p.emailNotifications,
        });
        this.ids = new Set(p.categoryIds);
        this.ready.set(true);
      });
  }
  contact = inject(FormBuilder).nonNullable.group({ phone: this.s.user()?.whatsappPhone ?? '' });

  savePhone(remove = false) {
    void this.run(async () => {
      const phone = remove ? null : normalizePhone(this.contact.controls.phone.value);
      const result = await this.s.api<{ whatsappPhone: string | null }>('/me/phone', 'PATCH', { phone });
      this.s.user.update(user => user && { ...user, whatsappPhone: result.whatsappPhone });
      this.contact.controls.phone.setValue(result.whatsappPhone ?? '');
      this.s.toast(phone ? 'تم حفظ رقم واتساب' : 'تم إيقاف مشاركة الرقم');
    });
  }
  save() {
    void this.run(async () => {
      const d = this.form.getRawValue();
      await this.s.api('/preferences', 'PUT', {
        preferredMajorId: Number(d.major) || null,
        preferredUniversityId: Number(d.uni) || null,
        preferredCity: d.city || null,
        emailNotifications: d.email,
        categoryIds: [...this.ids],
      });
      this.s.toast('تم حفظ التفضيلات');
    });
  }
}
