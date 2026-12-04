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
import { guestGuard } from './guest-guard';

describe('guestGuard', () => {
  const isAuthenticated = signal(false);
  let router: Router;

  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/login' } as RouterStateSnapshot;

  function runGuard() {
    return TestBed.runInInjectionContext(() => guestGuard(route, state));
  }

  beforeEach(() => {
    isAuthenticated.set(false);

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated } }],
    });
    router = TestBed.inject(Router);
  });

  it('should allow the navigation when the user is not authenticated', () => {
    expect(runGuard()).toBe(true);
  });

  it('should redirect to the home page when the user is already authenticated', () => {
    isAuthenticated.set(true);

    const result = runGuard();

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });
});
