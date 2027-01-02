import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { View } from '../../core/store';
@Component({
  imports: [RouterLink],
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
  update(id: number, status: string) {
    void this.run(async () => {
      await this.s.api('/orders/' + id + '/status', 'PATCH', { status });
      await this.s.refresh();
      this.s.toast('تم تحديث الطلب');
    });
  }
}
