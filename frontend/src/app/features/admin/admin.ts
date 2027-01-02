import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Message, Product, User } from '../../core/models';
import { View } from '../../core/store';
import { Reports } from '../moderation/reports';
import { ImportBooks } from './import';
interface Metric {
  label: string;
  value: number;
}
interface Dashboard {
  users: number;
  productsTotal: number;
  productsAvailable: number;
  ordersCompleted: number;
  ordersPending: number;
  reportsPending: number;
  productsByCategory: Metric[];
  productsByOfferType: Metric[];
  topMajors: Metric[];
}
@Component({ imports: [RouterLink, FormsModule, Reports, ImportBooks], templateUrl: './admin.html' })
export default class Admin extends View {
  tabs = [
    ['dash', 'الإحصائيات'],
    ['ads', 'الإعلانات'],
    ['reps', 'البلاغات'],
    ['msgs', 'الرسائل'],
    ['users', 'المستخدمون'],
    ['imp', 'استيراد الكتب'],
  ].filter((t) => this.s.admin() || ['ads', 'reps', 'msgs'].includes(t[0]));
  tab = signal(this.tabs[0][0]);
  ads = signal<Product[]>([]);
  users = signal<User[]>([]);
  msgs = signal<Message[]>([]);
  stats = signal<[string, number][]>([]);
  charts = signal<{ title: string; rows: Metric[]; max: number }[]>([]);
  constructor() {
    super();
    this.select(this.tab());
  }
  select(key: string) {
    void this.run(async () => {
      this.tab.set(key);
      await this.load();
    });
  }
  async load() {
    switch (this.tab()) {
      case 'ads':
        this.ads.set(await this.s.staffAds());
        break;
      case 'users':
        this.users.set(await this.s.api<User[]>('/admin/users'));
        break;
      case 'msgs':
        this.msgs.set(await this.s.pages<Message>('/support/inbox'));
        break;
      case 'dash': {
        const d = await this.s.api<Dashboard>('/admin/dashboard');
        this.stats.set([
          ['مستخدمون', d.users],
          ['إعلانات منشورة', d.productsTotal],
          ['إعلانات متاحة', d.productsAvailable],
          ['طلبات مكتملة', d.ordersCompleted],
          ['طلبات معلقة', d.ordersPending],
          ['بلاغات مفتوحة', d.reportsPending],
        ]);
        const chart = (title: string, rows: Metric[]) => ({
          title,
          rows,
          max: Math.max(1, ...rows.map((r) => r.value)),
        });
        this.charts.set([
          chart('الإعلانات حسب التصنيف', d.productsByCategory),
          chart('الإعلانات حسب نوع العملية', d.productsByOfferType),
          chart('أكثر التخصصات استخداماً', d.topMajors),
        ]);
      }
    }
  }
  change(path: string, data?: unknown) {
    void this.run(async () => {
      await this.s.api(path, data ? 'PATCH' : 'DELETE', data);
      this.s.toast('تم الحفظ');
      await this.load();
    });
  }
  remove(id: number) {
    if (confirm('هل تريد حذف هذا الإعلان؟')) this.change('/products/' + id);
  }
  update(u: User, data: object) {
    if (confirm('تأكيد تعديل حساب ' + u.fullName + '؟')) this.change('/admin/users/' + u.id, data);
  }
  resolve(id: string) {
    const reply = prompt('اكتب ردًا أو اتركه فارغًا لإغلاق الرسالة');
    if (reply !== null)
      this.change('/support/' + id + '/resolve', reply.trim() ? { reply: reply.trim() } : {});
  }
}
