import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order } from '../../core/models';
import { View } from '../../core/store';
@Component({
  imports: [RouterLink],
  styles: [`
    .btn.whatsapp { background: #117641; color: white; border-color: #117641; white-space: normal; }
    .btn.whatsapp:hover { background: #0c5c32; }
    @media(max-width: 500px) { .row.ad .side:has(.whatsapp) { grid-column: 1 / -1; } }
  `],
  template: ` @for (section of sections(); track section.title) {
    <h3 class="sec">
      {{ section.title }}
      @if (section.incoming && s.pending()) {
        ({{ s.pending() }} جديد)
      }
    </h3>
    <ul class="list">
      @for (r of section.rows; track r.id) {
        <li class="row ad">
          <div class="info">
            <h2>
              <a [routerLink]="['/item', r.productId]">{{ r.productTitle }}</a>
            </h2>
            <p class="note">
              {{
                section.incoming
                  ? r.requesterName + ' - طلب ' + labels.offers[r.orderType]
                  : 'من ' + r.ownerName
              }}
              - {{ date(r.createdAt) }}
            </p>
            @if (r.exchangeOfferText) {
              <p class="note">
                {{ section.incoming ? 'يعرض بالمقابل' : 'عرضك بالمقابل' }}: {{ r.exchangeOfferText }}
              </p>
            }
            <p>
              <span class="pill" [class]="r.status === 'COMPLETED' ? 'done' : r.status.toLowerCase()">{{
                labels.statuses[r.status]
              }}</span>
              @if (!section.incoming) {
                <span class="note">{{ hints[r.status] }}</span>
              }
            </p>
          </div>
          <div class="side">
            @if (r.status === 'ACCEPTED' || (r.status === 'COMPLETED' && r.orderType === 'BORROW')) {
              <button type="button" class="btn whatsapp" [disabled]="busy()" (click)="contact(r,section.incoming)">
                تواصل عبر واتساب
              </button>
            }
            @if (section.incoming) {
              @if (r.status === 'PENDING') {
                <button class="btn solid-s" [disabled]="busy()" (click)="update(r.id, 'ACCEPTED')">
                  قبول</button
                ><button class="btn ghost" [disabled]="busy()" (click)="update(r.id, 'REJECTED')">رفض</button>
              }
              @if (r.status === 'ACCEPTED') {
                <button class="btn solid-s" [disabled]="busy()" (click)="update(r.id, 'COMPLETED')">
                  تم التسليم
                </button>
              }
              @if (r.status === 'COMPLETED' && r.orderType === 'BORROW') {
                <button class="btn ghost" [disabled]="busy()" (click)="update(r.id, 'RETURNED')">
                  تم الإرجاع
                </button>
              }
            }
            @if (r.status === 'ACCEPTED' || (!section.incoming && r.status === 'PENDING')) {
              <button
                class="btn ghost"
                data-act="cancel"
                [disabled]="busy()"
                (click)="update(r.id, 'CANCELLED')"
              >
                {{ section.incoming ? 'إلغاء الحجز' : 'إلغاء الطلب' }}
              </button>
            }
          </div>
        </li>
      } @empty {
        <li class="empty">
          {{ section.incoming ? 'لا توجد طلبات واردة' : 'لم ترسل طلباً بعد.' }}
          @if (!section.incoming) {
            <a routerLink="/home" class="lnk">تصفح الإعلانات</a>
          }
        </li>
      }
    </ul>
  }`,
})
export default class Orders extends View {
  sections = computed(() => [
    {
      incoming: true,
      title: 'طلبات وصلتني',
      rows: [...this.s.incoming()].sort(
        (a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING') || b.id - a.id,
      ),
    },
    { incoming: false, title: 'طلبات أرسلتها', rows: this.s.outgoing() },
  ]);
  hints: Record<string, string> = {
    CANCELLED: 'تم إلغاء الطلب',
    PENDING: 'بانتظار رد صاحب الإعلان',
    ACCEPTED: 'تم قبول طلبك، تواصل مع صاحب الإعلان للتسليم',
    REJECTED: 'لم يتم قبول طلبك',
    COMPLETED: 'تم التسليم',
    RETURNED: 'انتهى هذا الطلب',
  };
  contact(order: Order, incoming: boolean) {
    void this.run(async () => {
      const { phone } = await this.s.api<{ phone: string }>('/orders/' + order.id + '/contact');
      if (this.destroy.destroyed) return;
      const name = incoming ? order.requesterName : order.ownerName;
      const action = order.status === 'COMPLETED' ? 'الإرجاع'
        : order.orderType === 'EXCHANGE' ? 'التبادل' : 'التسليم';
      const text = 'مرحبًا ' + name + '، أنا ' + this.s.user()?.fullName +
        ' من UniMarket. بخصوص «' + order.productTitle + '»، متى وأين يناسبك ' + action + '؟';
      window.location.assign('https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(text));
    });
  }
  update(id: number, status: string) {
    void this.run(async () => {
      await this.s.api('/orders/' + id + '/status', 'PATCH', { status });
      await this.s.refresh();
      this.s.toast('تم تحديث الطلب');
    });
  }
}
