import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  provideRouter,
  withHashLocation,
  withRouterConfig,
  withInMemoryScrolling,
  RouteReuseStrategy,
  BaseRouteReuseStrategy,
  ActivatedRouteSnapshot,
} from '@angular/router';
import { authorize } from './core/store';
import { routes } from './app.routes';
// Recreate a form when its listing id or account role changes.
class PageReuse extends BaseRouteReuseStrategy {
  override shouldReuseRoute(a: ActivatedRouteSnapshot, b: ActivatedRouteSnapshot) {
    return super.shouldReuseRoute(a, b) && a.url.toString() === b.url.toString();
  }
}
export const config: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([authorize])),
    provideRouter(
      routes,
      withHashLocation(),
      withRouterConfig({ onSameUrlNavigation: 'reload' }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    { provide: RouteReuseStrategy, useClass: PageReuse },
  ],
};
