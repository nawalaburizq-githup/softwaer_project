import { Component, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { View } from '../../core/store';
import { Page } from '../../core/models';
import { Cards } from '../../shared/cards';
@Component({
  imports: [FormsModule, Cards],
  template: ` <div id="hero">
      <section class="hero">
        <div class="inner">
          <h2>سوق الطلاب لاستعارة وتبادل الكتب والسلايدات</h2>
          <p>استعر أو بادل كتبك وسلايداتك مع زملائك في الجامعة، بدون أي شراء.</p>
          <input
            type="search"
            id="q"
            name="search-q"
            autocomplete="off"
            enterkeyhint="search"
            [(ngModel)]="f.q"
            (ngModelChange)="search(1, 250)"
            placeholder="اسم الكتاب أو الدكتور أو التخصص"
          />
        </div>
      </section>
    </div>
    <div class="market-content">
      <div class="strip">
        <span
          ><b id="total">{{ result()?.totalElements ?? '…' }}</b> نتيجة للبحث</span
        ><span
          ><b>{{ done() }}</b> طلب مكتمل بحسابك</span
        >
      </div>
      <div class="chips" id="chips">
        <button [class.on]="!f.cat" (click)="f.cat = ''; search()">الكل</button>
        @for (c of s.categories(); track c.id) {
          <button [class.on]="f.cat === c.id.toString()" (click)="f.cat = c.id.toString(); search()">
            {{ labels.categories[c.name] }}
          </button>
        }
      </div>
      <div class="filters">
        <select id="fo" aria-label="نوع العرض" [(ngModel)]="f.offer" (ngModelChange)="search()">
          <option value="">كل العروض</option>
          <option value="BORROW">استعارة</option>
          <option value="EXCHANGE">تبادل</option>
        </select>
        <select id="fa" aria-label="التوفر" [(ngModel)]="f.av" (ngModelChange)="search()">
          <option value="available">المتاح فقط</option>
          <option value="all">الكل مع غير المتاح</option>
        </select>
        <select id="fs" aria-label="الترتيب" [(ngModel)]="f.sort" (ngModelChange)="search()">
          <option value="rel">الأكثر تطابقاً</option>
          <option value="new">الأحدث</option>
        </select>
      </div>
      <p id="count" class="count">
        {{ busy() ? 'جارٍ البحث…' : error() || (result()?.totalElements ?? 0) + ' نتيجة' }}
      </p>
      @if (error()) {
        <div class="pager"><button (click)="search(f.page)">إعادة المحاولة</button></div>
      } @else if (result(); as r) {
        <um-cards [items]="r.content" />
        <div id="pager" class="pager">
          @if (r.totalPages > 1) {
            <button (click)="search(f.page - 1)" [disabled]="f.page === 1">السابق</button
            ><span>{{ f.page }} / {{ r.totalPages }}</span
            ><button (click)="search(f.page + 1)" [disabled]="f.page >= r.totalPages">التالي</button>
          }
        </div>
      }
    </div>`,
})
export default class Home extends View {
  f = this.s.filters;
  result = signal<Page | null>(null);
  timer?: number;
  revision = 0;
  done = computed(
    () =>
      [...this.s.incoming(), ...this.s.outgoing()].filter((o) => ['COMPLETED', 'RETURNED'].includes(o.status))
        .length,
  );
  constructor() {
    super();
    this.search(this.f.page);
    this.destroy.onDestroy(() => {
      clearTimeout(this.timer);
      this.revision++;
    });
  }
  search(page = 1, delay = 0) {
    clearTimeout(this.timer);
    this.busy.set(true);
    this.error.set('');
    this.f.page = page;
    const rev = ++this.revision;
    this.timer = window.setTimeout(async () => {
      const { q, sort, cat, offer, av } = this.f;
      const params = new URLSearchParams({
        q: q.trim(),
        sort,
        availability: av,
        size: '5',
        page: String(page - 1),
      });
      if (cat) params.set('categoryId', cat);
      if (offer) params.set('offerType', offer);
      try {
        const data = await this.s.api<Page>('/products?' + params);
        if (rev !== this.revision) return;
        if (page > Math.max(1, data.totalPages)) return this.search(Math.max(1, data.totalPages));
        this.result.set(data);
      } catch (e) {
        if (rev === this.revision) this.error.set((e as Error).message);
      } finally {
        if (rev === this.revision) this.busy.set(false);
      }
    }, delay);
  }
}
