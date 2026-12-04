import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthService } from '../services/auth-service';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  const isAuthenticated = signal(false);
  let router: Router;

  const route = {} as ActivatedRouteSnapshot;
  const stateFor = (url: string) => ({ url }) as RouterStateSnapshot;

  function runGuard(url = '/profile') {
    return TestBed.runInInjectionContext(() => authGuard(route, stateFor(url)));
  }

  beforeEach(() => {
    isAuthenticated.set(false);

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated } }],
    });
    router = TestBed.inject(Router);
  });

  it('should allow the navigation when the user is authenticated', () => {
    isAuthenticated.set(true);

    expect(runGuard()).toBe(true);
  });

  it('should redirect to /login with the requested url when the user is not authenticated', () => {
    const result = runGuard('/profile');

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fprofile');
  });

  it('should keep the query string of the requested url in returnUrl', () => {
    const result = runGuard('/profile?tab=stats');

    expect((result as UrlTree).queryParams).toStrictEqual({
      returnUrl: '/profile?tab=stats',
    });
  });

  it('should read the authentication state at each navigation', () => {
    expect(runGuard()).toBeInstanceOf(UrlTree);

    isAuthenticated.set(true);

    expect(runGuard()).toBe(true);
  });
});
