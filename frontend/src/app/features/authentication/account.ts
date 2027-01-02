import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { View } from '../../core/store';
import { Product, login } from '../../core/models';
import { Cards } from '../../shared/cards';
@Component({
  imports: [RouterLink, Cards],
  template: ` @if (s.user(); as u) {
      <div class="profile">
        <div class="avatar">{{ u.fullName.charAt(0) }}</div>
        <h2>{{ u.fullName }}</h2>
        <p class="note">{{ labels.roles[u.role] }} - {{ u.studentNumber || u.email }}</p>
        <div class="acts">
          <a class="btn" routerLink="/favs">المفضلة</a><a class="btn" routerLink="/settings">الإعدادات</a>
          @if (s.staff()) {
            <a class="btn solid-s" routerLink="/admin">لوحة الإدارة</a>
          }
          <button class="btn ghost" data-act="logout" (click)="s.logout()">خروج</button>
        </div>
      </div>
      <h3 class="sec">إعلاناتي ({{ mine().length }})</h3>
      @if (!busy()) {
        <um-cards [items]="mine()" empty="لم تنشر شيئاً بعد." />
      }
    } @else {
      <p class="intro-box">اختر طريقة الدخول المناسبة لك</p>
      <div class="roles">
        @for (l of login; track l.path) {
          <a class="role" [routerLink]="['/login', l.path]"
            ><b>{{ l.title }}</b
            ><span>{{ l.hint }}</span></a
          >
        }
      </div>
    }`,
})
export default class Account extends View {
  login = login;
  mine = signal<Product[]>([]);
  constructor() {
    super();
    if (this.s.user())
      void this.run(async () => this.mine.set(await this.s.api<Product[]>('/products/mine')));
  }
}
