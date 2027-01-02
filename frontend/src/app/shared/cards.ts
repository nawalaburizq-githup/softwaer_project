import { Component, input, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { View } from '../core/store';
import { Product } from '../core/models';
@Component({
  selector: 'um-heart',
  template: ` <button
    [class]="big() ? 'btn' : 'heart'"
    [class.on]="saved()"
    data-act="fav"
    aria-label="المفضلة"
    [disabled]="busy()"
    (click)="toggle()"
  >
    {{ saved() ? '♥' : '♡' }}{{ big() ? (saved() ? ' في المفضلة' : ' أضف للمفضلة') : '' }}
  </button>`,
})
export class Heart extends View {
  item = input.required<Product>();
  big = input(false);
  saved = computed(() => this.s.favorites().some((p) => p.id === this.item().id));
  toggle() {
    if (!this.s.user()) return this.go('me');
    void this.run(async () => {
      const saved = this.saved();
      await this.s.api('/favorites/' + this.item().id, saved ? 'DELETE' : 'PUT');
      await this.s.refresh();
      this.s.toast(saved ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
    });
  }
}
@Component({
  selector: 'um-request',
  imports: [ReactiveFormsModule],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: ` @if (item().ownerId === s.user()?.id) {
      <span class="note">إعلانك</span>
    } @else if (active(); as r) {
      <span class="pill" [class]="r.status === 'COMPLETED' ? 'done' : r.status.toLowerCase()">{{
        labels.statuses[r.status]
      }}</span>
      @if (r.status !== 'COMPLETED') {
        <button class="btn ghost" data-act="cancel" [disabled]="busy()" (click)="cancel(r.id)">
          إلغاء الطلب
        </button>
      }
    } @else if (item().status === 'AVAILABLE') {
      <button
        class="btn"
        [class]="big() ? 'solid' : 'solid-s'"
        data-act="req"
        [disabled]="busy()"
        (click)="request()"
      >
        {{ item().offerType === 'BORROW' ? 'اطلب استعارة' : 'اقترح تبادلاً' }}
      </button>
    } @else {
      <button class="btn" disabled>غير متاح حالياً</button>
    }
    @if (open()) {
      <div class="modal" (click)="open.set(false)">
        <form
          class="modal-box"
          role="dialog"
          aria-label="اقتراح تبادل"
          (click)="$event.stopPropagation()"
          (submit)="$event.preventDefault(); send(msg.value.trim())"
        >
          <h3>اقتراح تبادل</h3>
          <label
            >ماذا تعرض بالمقابل؟<textarea
              name="msg"
              rows="3"
              maxlength="150"
              [formControl]="msg"
              placeholder="اكتب اسم الكتاب أو السلايدات التي ستقدمها، واسم الدكتور"
            ></textarea>
          </label>
          <p class="err">{{ error() }}</p>
          <div class="modal-acts">
            <button class="btn solid-s" type="submit" [disabled]="busy()">إرسال الاقتراح</button
            ><button class="btn ghost" type="button" (click)="open.set(false)">إلغاء</button>
          </div>
        </form>
      </div>
    }`,
})
export class Request extends View {
  item = input.required<Product>();
  big = input(false);
  open = signal(false);
  msg = new FormControl('', { nonNullable: true });
  active = computed(() =>
    this.s
      .outgoing()
      .find((o) => o.productId === this.item().id && ['PENDING', 'ACCEPTED', 'COMPLETED'].includes(o.status)),
  );
  request() {
    if (!this.s.user()) return this.go('me');
    if (this.item().offerType === 'EXCHANGE') {
      this.error.set('');
      this.open.set(true);
    } else this.send(null);
  }
  send(exchangeOfferText: string | null) {
    if (exchangeOfferText !== null && exchangeOfferText.length < 3)
      return this.error.set('اكتب ما تعرضه بالمقابل');
    void this.run(async () => {
      await this.s.api('/orders', 'POST', {
        productId: this.item().id,
        orderType: this.item().offerType,
        exchangeOfferText,
      });
      this.open.set(false);
      this.msg.reset();
      await this.s.refresh();
      this.s.toast('تم إرسال الطلب');
    });
  }
  cancel(id: number) {
    void this.run(async () => {
      await this.s.api('/orders/' + id + '/status', 'PATCH', { status: 'CANCELLED' });
      await this.s.refresh();
      this.s.toast('تم إلغاء الطلب');
    });
  }
}
@Component({
  selector: 'um-cards',
  imports: [RouterLink, Heart, Request],
  template: ` <ul class="list" id="list">
    @for (a of items(); track a.id) {
      <li class="row ad">
        <div class="info">
          <h2>
            <a [routerLink]="['/item', a.id]">{{ a.title }}</a>
          </h2>
          <p class="meta">
            {{ labels.categories[name(s.categories(), a.categoryId)] }} -
            {{ labels.conditions[a.materialFormat || a.condition || ''] }} - {{ name(s.majors(), a.majorId) }}
          </p>
          @if (a.doctorName) {
            <p class="note">الدكتور: {{ a.doctorName }}</p>
          }
          @if (a.exchangeWant) {
            <p class="want">
              يريد بالمقابل: <b>{{ a.exchangeWant }}</b>
            </p>
          }
          @if (a.loanPeriod) {
            <p class="note">مدة الاستعارة: {{ labels.periods[a.loanPeriod] }}</p>
          }
          <p class="note">
            {{ a.universityId ? name(s.universities(), a.universityId) + ' - ' : '' }}من
            {{ a.ownerName || s.user()?.fullName || 'طالب' }}
          </p>
        </div>
        <div class="side">
          <span class="tag" [class]="a.offerType === 'BORROW' ? 'ok' : 'sale'">{{
            labels.offers[a.offerType]
          }}</span
          ><um-heart [item]="a" />
        </div>
        <div class="ad-foot">
          <span class="avail" [class]="a.status.toLowerCase()">{{ labels.availability[a.status] }}</span
          ><span class="ad-req"><um-request [item]="a" /></span>
        </div>
      </li>
    } @empty {
      <li class="empty">{{ empty() }} <a class="lnk" routerLink="/add">أضف إعلاناً</a></li>
    }
  </ul>`,
})
export class Cards extends View {
  items = input.required<Product[]>();
  empty = input('لا توجد إعلانات مطابقة.');
}
