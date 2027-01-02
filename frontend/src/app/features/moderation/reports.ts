import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { View } from '../../core/store';
import { Report } from '../../core/models';
@Component({
  selector: 'um-reports',
  imports: [RouterLink],
  template: ` <ul class="list">
    @for (r of rows(); track r.id) {
      <li class="row ad">
        <div class="info">
          <h2>
            <a [routerLink]="['/item', r.productId]">{{ r.productTitle || 'إعلان محذوف' }}</a>
          </h2>
          <p class="note">السبب: {{ labels.reasons[r.reason] }} - من {{ r.reporter }}</p>
        </div>
        <div class="side">
          @if (r.productTitle) {
            <button class="btn solid-s" [disabled]="busy()" (click)="review(r, true)">إخفاء الإعلان</button>
          }
          <button class="btn ghost" [disabled]="busy()" (click)="review(r, false)">تجاهل</button>
        </div>
      </li>
    } @empty {
      <li class="empty">{{ error() || (busy() ? 'جارٍ التحميل…' : 'لا توجد بلاغات مفتوحة') }}</li>
    }
  </ul>`,
})
export class Reports extends View {
  rows = signal<Report[]>([]);
  constructor() {
    super();
    void this.run(() => this.load());
  }
  async load() {
    this.rows.set(await this.s.api<Report[]>('/moderation/reports'));
  }
  review(r: Report, hideProduct: boolean) {
    void this.run(async () => {
      await this.s.api('/moderation/reports/' + r.id, 'PATCH', {
        hideProduct,
        status: hideProduct ? 'ACTION_TAKEN' : 'DISMISSED',
      });
      this.s.toast('تم الحفظ');
      await this.load();
    });
  }
}
