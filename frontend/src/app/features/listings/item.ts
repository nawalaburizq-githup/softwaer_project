import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { View } from '../../core/store';
import { Product } from '../../core/models';
import { Heart, Request } from '../../shared/cards';
@Component({
  imports: [RouterLink, Heart, Request, ReactiveFormsModule],
  template: ` @if (item(); as a) {
      <div class="detail">
        <div class="avail-bar" [class]="a.status.toLowerCase()">
          <b>{{ labels.availability[a.status] }}</b
          ><span>{{
            hints[a.status] ||
              (a.offerType === 'BORROW' ? 'يمكنك طلب استعارته الآن' : 'يمكنك اقتراح تبادل الآن')
          }}</span>
        </div>
        <span class="tag" [class]="a.offerType === 'BORROW' ? 'ok' : 'sale'">{{
          labels.offers[a.offerType]
        }}</span>
        <h2>{{ a.title }}</h2>
        <table class="facts">
          <tbody>
            @for (row of facts(a); track row[0]) {
              @if (row[1]) {
                <tr>
                  <th>{{ row[0] }}</th>
                  <td>{{ row[1] }}</td>
                </tr>
              }
            }
          </tbody>
        </table>
        <div class="acts">
          @if (a.ownerId === s.user()?.id) {
            <a class="btn" [routerLink]="['/add', a.id]">تعديل</a>
          } @else {
            <um-request [item]="a" [big]="true" /><um-heart [item]="a" [big]="true" />
            @if (s.staff()) {
              <button class="btn ghost" [disabled]="busy()" (click)="visibility(a)">
                {{ a.status === 'HIDDEN' ? 'إظهار الإعلان' : 'إخفاء الإعلان' }}
              </button>
            }
          }
          @if (a.ownerId === s.user()?.id || s.admin()) {
            <button class="btn ghost" data-act="del" [disabled]="busy()" (click)="remove(a)">
              حذف الإعلان
            </button>
          }
        </div>
        @if (s.user() && a.ownerId !== s.user()?.id) {
          <details class="rep">
            <summary>الإبلاغ عن الإعلان</summary>
            <form id="rf" (submit)="$event.preventDefault(); report(a)">
              <select name="reason" [formControl]="reason">
                @for (r of keys(labels.reasons); track r) {
                  <option [value]="r">{{ labels.reasons[r] }}</option>
                }</select
              ><button class="btn" type="submit" [disabled]="busy()">إرسال البلاغ</button>
            </form>
          </details>
        }
      </div>
    } @else {
      <p class="empty">{{ error() || 'جارٍ التحميل…' }}</p>
    }`,
})
export default class Item extends View {
  item = signal<Product | null>(null);
  reason = new FormControl('INAPPROPRIATE');
  hints: Record<string, string> = {
    RESERVED: 'تم قبول طلب أحد الطلاب وهو بانتظار التسليم',
    HIDDEN: 'هذا الإعلان غير ظاهر للطلاب',
    BORROWED: 'سيعود متاحاً عندما يُرجَع إلى صاحبه',
    EXCHANGED: 'تم التبادل ولم يعد متاحاً',
  };
  constructor() {
    super();
    void this.run(async () => {
      const id = this.route.snapshot.params['id'];
      if (!/^\d+$/.test(id)) throw Error('رقم الإعلان غير صالح');
      this.item.set(await this.s.api<Product>('/products/' + id));
    });
  }
  facts(a: Product) {
    return [
      ['الحالة', this.labels.conditions[a.materialFormat || a.condition || '']],
      ['التصنيف', this.labels.categories[this.name(this.s.categories(), a.categoryId)]],
      ['التخصص', this.name(this.s.majors(), a.majorId)],
      ['الدكتور', a.doctorName],
      a.offerType === 'BORROW'
        ? ['مدة الاستعارة', this.labels.periods[a.loanPeriod || '']]
        : ['يريد بالمقابل', a.exchangeWant],
      ['مكان التسليم', a.pickupPlace],
      ['الجامعة', this.name(this.s.universities(), a.universityId)],
      ['صاحب الإعلان', a.ownerName || this.s.user()?.fullName],
      ['المساق', a.courseName],
      ['ISBN', a.isbn],
      ['الوصف', a.description],
    ];
  }
  remove(a: Product) {
    if (confirm('هل تريد حذف هذا الإعلان؟'))
      void this.run(async () => {
        await this.s.api('/products/' + a.id, 'DELETE');
        this.s.toast('تم حذف الإعلان');
        this.go(a.ownerId === this.s.user()?.id ? 'me' : 'admin');
      });
  }
  visibility(a: Product) {
    void this.run(async () => {
      const hidden = a.status !== 'HIDDEN';
      await this.s.api('/products/' + a.id + '/visibility', 'PATCH', { hidden });
      this.item.set({ ...a, status: hidden ? 'HIDDEN' : 'AVAILABLE' });
      this.s.toast('تم الحفظ');
    });
  }
  report(a: Product) {
    void this.run(async () => {
      await this.s.api('/reports', 'POST', { productId: a.id, reason: this.reason.value });
      this.s.toast('تم إرسال البلاغ');
    });
  }
}
