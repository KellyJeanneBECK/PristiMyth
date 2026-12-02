import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Mock } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../services/auth-service';
import { TokenStorage } from '../services/token-storage';
import { createFakeStorage } from '../testing/fake-storage';
import { authInterceptor } from './auth-interceptor';
import { SKIP_AUTH } from './skip-auth';

const apiUrl = environment.apiUrl;
const meUrl = `${apiUrl}/auth/me`;
const refreshUrl = `${apiUrl}/auth/refresh`;

function respondUnauthorized(request: TestRequest): void {
  request.flush(null, { status: 401, statusText: 'Unauthorized' });
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokenStorage: TokenStorage;
  let authService: AuthService;
  let navigateByUrlMock: Mock<Router['navigateByUrl']>;

  function get(url: string): { value?: unknown; error?: unknown } {
    const outcome: { value?: unknown; error?: unknown } = {};
    http.get(url).subscribe({
      next: (value) => (outcome.value = value),
      error: (error: unknown) => (outcome.error = error),
    });
    return outcome;
  }

  beforeEach(() => {
    vi.stubGlobal('localStorage', createFakeStorage());
    navigateByUrlMock = vi.fn<Router['navigateByUrl']>().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigateByUrl: navigateByUrlMock } },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    tokenStorage = TestBed.inject(TokenStorage);
    authService = TestBed.inject(AuthService);

    tokenStorage.saveTokens({
      accessToken: 'access-old',
      refreshToken: 'refresh-1',
    });
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Bearer header', () => {
    it('should add the Bearer header to API requests', () => {
      get(meUrl);

      const request = httpMock.expectOne(meUrl);

      expect(request.request.headers.get('Authorization')).toBe('Bearer access-old');
      request.flush({});
    });

    it('should not add a header when there is no access token', () => {
      localStorage.clear();
      get(meUrl);

      const request = httpMock.expectOne(meUrl);

      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    });

    it('should not add a header to requests marked SKIP_AUTH', () => {
      http
        .get(`${apiUrl}/auth/public`, {
          context: new HttpContext().set(SKIP_AUTH, true),
        })
        .subscribe();

      const request = httpMock.expectOne(`${apiUrl}/auth/public`);

      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    });

    it('should not send the token to another host', () => {
      get('https://example.com/data');

      const request = httpMock.expectOne('https://example.com/data');

      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    });
  });

  describe('errors other than 401', () => {
    it('should pass a 500 through without refreshing', () => {
      const outcome = get(`${apiUrl}/scenarios`);

      httpMock
        .expectOne(`${apiUrl}/scenarios`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      httpMock.expectNone(refreshUrl);
      expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
      expect((outcome.error as HttpErrorResponse).status).toBe(500);
    });
  });

  describe('refresh on 401', () => {
    it('should refresh the tokens and replay the request after a 401', () => {
      const outcome = get(meUrl);

      const first = httpMock.expectOne(meUrl);
      expect(first.request.headers.get('Authorization')).toBe('Bearer access-old');
      respondUnauthorized(first);

      const refresh = httpMock.expectOne(refreshUrl);
      expect(refresh.request.method).toBe('POST');
      expect(refresh.request.body).toStrictEqual({ refreshToken: 'refresh-1' });
      expect(refresh.request.headers.has('Authorization')).toBe(false);
      refresh.flush({ accessToken: 'access-new', refreshToken: 'refresh-2' });

      const retry = httpMock.expectOne(meUrl);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer access-new');
      retry.flush({ id: 'u1' });

      expect(outcome.value).toStrictEqual({ id: 'u1' });
      expect(tokenStorage.getAccessToken()).toBe('access-new');
      expect(tokenStorage.getRefreshToken()).toBe('refresh-2');
    });

    it('should send only one refresh for parallel 401s', () => {
      const urls = [meUrl, `${apiUrl}/scenarios`, `${apiUrl}/games`];
      const outcomes = urls.map((url) => get(url));

      for (const url of urls) {
        respondUnauthorized(httpMock.expectOne(url));
      }

      httpMock
        .expectOne(refreshUrl)
        .flush({ accessToken: 'access-new', refreshToken: 'refresh-2' });

      for (const url of urls) {
        const retry = httpMock.expectOne(url);
        expect(retry.request.headers.get('Authorization')).toBe('Bearer access-new');
        retry.flush({ url });
      }

      expect(outcomes.map((outcome) => outcome.value)).toStrictEqual(urls.map((url) => ({ url })));
    });

    it('should clear the session when the refresh answers 401', () => {
      const outcome = get(meUrl);

      respondUnauthorized(httpMock.expectOne(meUrl));
      respondUnauthorized(httpMock.expectOne(refreshUrl));

      expect(tokenStorage.getAccessToken()).toBeNull();
      expect(tokenStorage.getRefreshToken()).toBeNull();
      expect(navigateByUrlMock).toHaveBeenCalledWith('/login');
      expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
    });

    it.each([429, 500, 503])(
      'should keep the session when the refresh fails with status %i',
      (status) => {
        const outcome = get(meUrl);

        respondUnauthorized(httpMock.expectOne(meUrl));
        httpMock.expectOne(refreshUrl).flush(null, { status, statusText: 'Error' });

        expect(tokenStorage.getRefreshToken()).toBe('refresh-1');
        expect(navigateByUrlMock).not.toHaveBeenCalled();
        expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
        expect((outcome.error as HttpErrorResponse).status).toBe(status);
      },
    );

    it('should keep the session on a network error during the refresh', () => {
      const outcome = get(meUrl);

      respondUnauthorized(httpMock.expectOne(meUrl));
      httpMock.expectOne(refreshUrl).error(new ProgressEvent('error'));

      expect(tokenStorage.getRefreshToken()).toBe('refresh-1');
      expect(navigateByUrlMock).not.toHaveBeenCalled();
      expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
      expect((outcome.error as HttpErrorResponse).status).toBe(0);
    });

    it('should end the session when there is no refresh token', () => {
      vi.spyOn(tokenStorage, 'getRefreshToken').mockReturnValue(null);
      const outcome = get(meUrl);

      respondUnauthorized(httpMock.expectOne(meUrl));

      httpMock.expectNone(refreshUrl);
      expect(navigateByUrlMock).toHaveBeenCalledWith('/login');
      expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
    });

    it('should replay with the new token when another tab already refreshed', () => {
      const outcome = get(meUrl);
      const first = httpMock.expectOne(meUrl);

      tokenStorage.saveTokens({
        accessToken: 'access-other-tab',
        refreshToken: 'refresh-other-tab',
      });
      respondUnauthorized(first);

      httpMock.expectNone(refreshUrl);
      const retry = httpMock.expectOne(meUrl);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer access-other-tab');
      retry.flush({ ok: true });
      expect(outcome.value).toStrictEqual({ ok: true });
    });

    it('should not loop when the replayed request fails again with 401', () => {
      const outcome = get(meUrl);

      respondUnauthorized(httpMock.expectOne(meUrl));
      httpMock
        .expectOne(refreshUrl)
        .flush({ accessToken: 'access-new', refreshToken: 'refresh-2' });
      respondUnauthorized(httpMock.expectOne(meUrl));

      httpMock.expectNone(refreshUrl);
      expect(outcome.error).toBeInstanceOf(HttpErrorResponse);
      expect((outcome.error as HttpErrorResponse).status).toBe(401);
      expect(navigateByUrlMock).not.toHaveBeenCalled();
    });

    it('should not refresh on a 401 from a public request', () => {
      let error: unknown;
      authService
        .login({ identifier: 'pseudoriginal', password: 'wrong' })
        .subscribe({ error: (e: unknown) => (error = e) });

      const request = httpMock.expectOne(`${apiUrl}/auth/login`);
      expect(request.request.headers.has('Authorization')).toBe(false);
      respondUnauthorized(request);

      httpMock.expectNone(refreshUrl);
      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect((error as HttpErrorResponse).status).toBe(401);
    });

    it('should start a new refresh for a later 401', () => {
      get(meUrl);
      respondUnauthorized(httpMock.expectOne(meUrl));
      httpMock
        .expectOne(refreshUrl)
        .flush({ accessToken: 'access-new', refreshToken: 'refresh-2' });
      httpMock.expectOne(meUrl).flush({});

      const gamesUrl = `${apiUrl}/games`;
      get(gamesUrl);
      const first = httpMock.expectOne(gamesUrl);
      expect(first.request.headers.get('Authorization')).toBe('Bearer access-new');
      respondUnauthorized(first);

      const secondRefresh = httpMock.expectOne(refreshUrl);
      expect(secondRefresh.request.body).toStrictEqual({
        refreshToken: 'refresh-2',
      });
      secondRefresh.flush({
        accessToken: 'access-newer',
        refreshToken: 'refresh-3',
      });
      httpMock.expectOne(gamesUrl).flush({});

      expect(tokenStorage.getAccessToken()).toBe('access-newer');
    });
  });
});
