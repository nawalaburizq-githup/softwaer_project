import { Component, inject, signal, ViewChild, ElementRef } from '@angular/core';
import {
  RouterLink,
  RouterOutlet,
  NavigationEnd,
  NavigationStart,
  NavigationCancel,
  NavigationError,
} from '@angular/router';
import { Store } from './core/store';
import { Theme } from './shared/theme';
import { login } from './core/models';
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, Theme],
  templateUrl: './app.html',
  host: { '(document:keydown.escape)': 'toggle(false)' },
})
export class App {
  s = inject(Store);
  menu = signal(false);
  login = login;
  loading = signal(true);
  page = signal('home');
  title = signal('');
  links = [
    ['home', 'الرئيسية'],
    ['add', 'أضف إعلاناً'],
    ['reqs', 'طلباتي'],
    ['notes', 'الإشعارات'],
  ];
  @ViewChild('drawer') drawer!: ElementRef<HTMLElement>;
  @ViewChild('button') button!: ElementRef<HTMLElement>;
  constructor() {
    this.s.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        this.loading.set(true);
        this.toggle(false);
      }
      if (e instanceof NavigationEnd) {
        this.page.set(e.urlAfterRedirects.split('/')[1]);
        this.title.set(
          this.s.router.routerState.snapshot.root.firstChild?.title?.split(' - ')[0] || 'UniMarket',
        );
        this.loading.set(false);
      }
      if (e instanceof NavigationCancel || e instanceof NavigationError) this.loading.set(false);
    });
  }
  toggle(open: boolean) {
    if (open === this.menu()) return;
    this.menu.set(open);
    document.body.classList.toggle('lock', open);
    setTimeout(() => (open ? this.drawer : this.button)?.nativeElement.focus());
  }
  back() {
    if (history.length > 1) history.back();
    else void this.s.router.navigateByUrl('/home');
  }
  retry() {
    location.reload();
  }
}
