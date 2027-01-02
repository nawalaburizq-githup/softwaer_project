import { inject, Injectable, signal, computed, DestroyRef } from '@angular/core';
import { HttpClient, HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { Router, ActivatedRoute, CanActivateFn } from '@angular/router';
import { firstValueFrom, throwError, catchError } from 'rxjs';
import {
  User,
  Product,
  Order,
  Ref,
  Page,
  roles,
  offers,
  categories,
  conditions,
  periods,
  reasons,
  statuses,
  availability,
  dateOf,
} from './models';
const key = 'unimarket.session';
export const authorize: HttpInterceptorFn = (req, next) => {
  const store = inject(Store),
    token = store.token();
  if (!req.url.startsWith('/api/')) return next(req);
  return next(token ? req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }) : req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (
        token &&
        token === store.token() &&
        (e.status === 401 || (e.status === 403 && e.error?.message === 'الحساب غير متاح'))
      ) {
        store.session(null);
        store.toast('انتهت الجلسة أو الحساب غير متاح. سجّل الدخول مجددًا.', true);
        void store.router.navigateByUrl('/me');
      }
      return throwError(
        () =>
          new Error(
            e.status === 0
              ? 'تعذّر الاتصال بالخادم. أعد المحاولة.'
              : e.status >= 500
                ? 'الخدمة غير متاحة حاليًا. أعد المحاولة لاحقًا.'
                : e.error?.message || 'تعذّر تنفيذ الطلب',
          ),
      );
    }),
  );
};
const filters = () => ({ q: '', cat: '', offer: '', av: 'available', sort: 'rel', page: 1 });
@Injectable({ providedIn: 'root' })
export class Store {
  readonly router = inject(Router);
  private http = inject(HttpClient);
  token = signal(sessionStorage.getItem(key));
  user = signal<User | null>(null);
  staff = computed(() => !!this.user() && this.user()?.role !== 'STUDENT');
  admin = computed(() => this.user()?.role === 'ADMIN');
  incoming = signal<Order[]>([]);
  outgoing = signal<Order[]>([]);
  pending = computed(() => this.incoming().filter((o) => o.status === 'PENDING').length);
  favorites = signal<Product[]>([]);
  unread = signal(0);
  categories = signal<Ref[]>([]);
  universities = signal<Ref[]>([]);
  majors = signal<Ref[]>([]);
  filters = filters();
  notice = signal({ text: '', bad: false });
  private timer?: number;
  toast(text: string, bad = false) {
    this.notice.set({ text, bad });
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.notice.set({ text: '', bad: false }), 4000);
  }
  session(token: string | null) {
    this.token.set(token);
    if (token) sessionStorage.setItem(key, token);
    else sessionStorage.removeItem(key);
    this.user.set(null);
    this.incoming.set([]);
    this.outgoing.set([]);
    this.favorites.set([]);
    this.unread.set(0);
    this.filters = filters();
    this.version++;
  }
  logout() {
    this.session(null);
    void this.router.navigateByUrl('/home');
  }
  async api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const token = this.token();
    const value = await firstValueFrom(this.http.request<T>(method, '/api' + path, { body, timeout: 25000 }));
    if (token !== this.token()) throw Error('تغيّرت الجلسة');
    return value;
  }
  async pages<T>(path: string) {
    const result: T[] = [];
    for (let page = 0; ; page++) {
      const part = await this.api<T[]>(path + '?page=' + page + '&size=50');
      result.push(...part);
      if (part.length < 50) return result;
    }
  }
  async staffAds() {
    const result: Product[] = [];
    for (let page = 0; ; page++) {
      const data = await this.api<Page>('/products?availability=staff&size=50&page=' + page);
      result.push(...data.content);
      if (page + 1 >= data.totalPages) return result;
    }
  }
  private version = 0;
  async refresh() {
    const current = ++this.version;
    const [user, refs] = await Promise.all([
      this.token() ? this.api<User>('/me') : null,
      this.categories().length
        ? null
        : Promise.all(['categories', 'universities', 'majors'].map((k) => this.api<Ref[]>('/ref/' + k))),
    ]);
    if (current !== this.version) return false;
    if (refs) {
      this.categories.set(refs[0].filter((c) => categories[c.name]));
      this.universities.set(refs[1]);
      this.majors.set(refs[2]);
    }
    if (user) {
      const [incoming, outgoing, favs, count] = await Promise.all([
        this.api<Order[]>('/orders/incoming'),
        this.api<Order[]>('/orders/mine'),
        this.api<Product[]>('/favorites'),
        this.api<{ count: number }>('/notifications/unread-count').catch(() => ({ count: 0 })),
      ]);
      if (current !== this.version) return false;
      this.incoming.set(incoming);
      this.outgoing.set(outgoing);
      this.favorites.set(favs);
      this.unread.set(count.count);
    }
    this.user.set(user);
    return true;
  }
  error = signal('');
}
export const guard: CanActivateFn = async (route) => {
  const s = inject(Store);
  s.error.set('');
  try {
    if (!(await s.refresh())) return false;
    if (route.data['auth'] && !s.user()) {
      s.toast('سجّل الدخول أولاً', true);
      return s.router.parseUrl('/me');
    }
    if (route.data['staff'] && !s.staff()) {
      s.toast('هذه الصفحة للمشرفين والمدير فقط.', true);
      return s.router.parseUrl('/me');
    }
    if (route.data['guest'] && s.user()) return s.router.parseUrl(s.staff() ? '/admin' : '/home');
    return true;
  } catch (e) {
    s.error.set((e as Error).message);
    return false;
  }
};
export abstract class View {
  s = inject(Store);
  route = inject(ActivatedRoute);
  destroy = inject(DestroyRef);
  busy = signal(false);
  error = signal('');
  labels = { roles, offers, categories, conditions, periods, reasons, statuses, availability };
  date = dateOf;
  keys = Object.keys;
  go(path: string) {
    if (!this.destroy.destroyed) void this.s.router.navigateByUrl('/' + path);
  }
  name(rows: Ref[], id?: number) {
    return rows.find((x) => x.id === id)?.name || '';
  }
  async run(task: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await task();
    } catch (e) {
      if (!this.destroy.destroyed) {
        this.error.set((e as Error).message);
        this.s.toast(this.error(), true);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
