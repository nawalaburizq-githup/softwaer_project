import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { View } from '../../core/store';
import { Notice } from '../../core/models';
@Component({
  imports: [RouterLink],
  template: ` <button class="btn" [disabled]="busy()" (click)="read()">تحديد الكل كمقروء</button>
    <ul class="list">
      @for (n of notes(); track n.id) {
        <li class="row note-row" [class.unread]="!n.read">
          <div class="info">
            <a [routerLink]="n.type === 'NEW_PRODUCT' ? ['/item', n.refId] : ['/reqs']">{{ n.message }}</a>
            <p>{{ date(n.createdAt) }}</p>
          </div>
          @if (!n.read) {
            <button class="btn" [disabled]="busy()" (click)="read(n.id)">قرأت</button>
          }
        </li>
      } @empty {
        <li class="empty">{{ error() || (busy() ? 'جارٍ التحميل…' : 'لا توجد إشعارات.') }}</li>
      }
    </ul>`,
})
export default class Notes extends View {
  notes = signal<Notice[]>([]);
  constructor() {
    super();
    this.read('');
  }
  read(id?: string) {
    void this.run(async () => {
      if (id !== '') await this.s.api('/notifications/' + (id ? id + '/read' : 'read-all'), 'POST');
      this.notes.set(await this.s.pages<Notice>('/notifications'));
      this.s.unread.set(this.notes().filter((n) => !n.read).length);
    });
  }
}
