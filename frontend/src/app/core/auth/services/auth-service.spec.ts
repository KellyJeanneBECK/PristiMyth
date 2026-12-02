import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { SKIP_AUTH } from '../interceptors/skip-auth';
import type { AuthTokens } from '../models/auth-tokens';
import type { PublicUser } from '../models/public-user';
import { createFakeStorage } from '../testing/fake-storage';
import { AuthService } from './auth-service';
import { TokenStorage } from './token-storage';

describe('AuthService', () => {
  const authUrl = `${environment.apiUrl}/auth`;
  const credentials = { identifier: 'pseudoriginal', password: 'secret' };
  const tokens: AuthTokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };
  const user: PublicUser = {
    id: 'user-1',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  let service: AuthService;
  let tokenStorage: TokenStorage;
  let http: HttpTestingController;

  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    vi.stubGlobal('localStorage', createFakeStorage());

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    tokenStorage = TestBed.inject(TokenStorage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  describe('login', () => {
    it('should save the tokens, then load the current user', () => {
      let result: PublicUser | undefined;
      service.login(credentials).subscribe((value) => (result = value));

      const loginRequest = http.expectOne(`${authUrl}/login`);
      expect(loginRequest.request.method).toBe('POST');
      expect(loginRequest.request.body).toStrictEqual(credentials);

      http.expectNone(`${authUrl}/me`);
      loginRequest.flush(tokens);
      expect(tokenStorage.getAccessToken()).toBe(tokens.accessToken);
      expect(tokenStorage.getRefreshToken()).toBe(tokens.refreshToken);

      http.expectOne(`${authUrl}/me`).flush(user);

      expect(result).toStrictEqual(user);
      expect(service.currentUser()).toStrictEqual(user);
      expect(service.isAuthenticated()).toBe(true);
    });

    it('should mark the login request as public (no Bearer, no refresh)', () => {
      service.login(credentials).subscribe();

      const request = http.expectOne(`${authUrl}/login`);

      expect(request.request.context.get(SKIP_AUTH)).toBe(true);
      request.flush(tokens);
      http.expectOne(`${authUrl}/me`).flush(user);
    });

    it('should not load the user nor save tokens when the credentials are rejected', () => {
      let error: unknown;
      service.login(credentials).subscribe({ error: (e: unknown) => (error = e) });

      http.expectOne(`${authUrl}/login`).flush({ message: 'Unauthorized' }, unauthorized);

      http.expectNone(`${authUrl}/me`);
      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect((error as HttpErrorResponse).status).toBe(401);
      expect(tokenStorage.getAccessToken()).toBeNull();
      expect(service.isAuthenticated()).toBe(false);
    });
  });

  describe('restoreSession', () => {
    function collect() {
      const values: boolean[] = [];
      let error: unknown = null;
      let completed = false;
      service.restoreSession().subscribe({
        next: (value) => values.push(value),
        error: (e: unknown) => (error = e),
        complete: () => (completed = true),
      });
      return {
        values,
        get error() {
          return error;
        },
        get completed() {
          return completed;
        },
      };
    }

    it('should answer true without any request when the user is already loaded', () => {
      service.loadCurrentUser().subscribe();
      http.expectOne(`${authUrl}/me`).flush(user);

      const result = collect();

      http.expectNone(`${authUrl}/me`);
      expect(result.values).toStrictEqual([true]);
    });

    it('should answer false without any request when there is no refresh token', () => {
      const result = collect();

      http.expectNone(`${authUrl}/me`);
      expect(result.values).toStrictEqual([false]);
    });

    it('should load the user and answer true when a refresh token exists', () => {
      tokenStorage.saveTokens(tokens);

      const result = collect();
      http.expectOne(`${authUrl}/me`).flush(user);

      expect(result.values).toStrictEqual([true]);
      expect(result.completed).toBe(true);
      expect(service.currentUser()).toStrictEqual(user);
    });

    it.each([
      { status: 401, statusText: 'Unauthorized' },
      { status: 500, statusText: 'Internal Server Error' },
      { status: 503, statusText: 'Service Unavailable' },
    ])(
      'should answer false (without error) and keep the tokens when /me answers $status',
      (response) => {
        tokenStorage.saveTokens(tokens);

        const result = collect();
        http.expectOne(`${authUrl}/me`).flush({}, response);

        expect(result.values).toStrictEqual([false]);
        expect(result.error).toBeNull();
        expect(result.completed).toBe(true);
        expect(service.isAuthenticated()).toBe(false);
        expect(tokenStorage.getRefreshToken()).toBe(tokens.refreshToken);
      },
    );

    it('should answer false and keep the tokens when the server is unreachable', () => {
      tokenStorage.saveTokens(tokens);

      const result = collect();
      http.expectOne(`${authUrl}/me`).error(new ProgressEvent('error'));

      expect(result.values).toStrictEqual([false]);
      expect(tokenStorage.getRefreshToken()).toBe(tokens.refreshToken);
    });
  });

  describe('logout', () => {
    it('should clear the session right away, then tell the server', () => {
      tokenStorage.saveTokens(tokens);
      service.loadCurrentUser().subscribe();
      http.expectOne(`${authUrl}/me`).flush(user);

      service.logout().subscribe();

      expect(service.isAuthenticated()).toBe(false);
      expect(tokenStorage.getAccessToken()).toBeNull();
      expect(tokenStorage.getRefreshToken()).toBeNull();

      const request = http.expectOne(`${authUrl}/logout`);
      expect(request.request.body).toStrictEqual({ refreshToken: tokens.refreshToken });
      expect(request.request.context.get(SKIP_AUTH)).toBe(true);
      request.flush(null);
    });

    it('should complete without error when the server call fails', () => {
      tokenStorage.saveTokens(tokens);
      let completed = false;
      let error: unknown = null;

      service.logout().subscribe({
        error: (e: unknown) => (error = e),
        complete: () => (completed = true),
      });
      http.expectOne(`${authUrl}/logout`).flush({}, { status: 500, statusText: 'Server Error' });

      expect(error).toBeNull();
      expect(completed).toBe(true);
    });

    it('should not call the server when there is no refresh token', () => {
      let completed = false;

      service.logout().subscribe({ complete: () => (completed = true) });

      http.expectNone(`${authUrl}/logout`);
      expect(completed).toBe(true);
    });
  });
});
