import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, signal, Service } from '@angular/core';
import {
  catchError,
  Observable,
  of,
  finalize,
  shareReplay,
  tap,
  throwError,
  switchMap,
  map,
} from 'rxjs';
import { environment } from '../../../../environments/environment';
import { TokenStorage } from './token-storage';
import type { AuthTokens } from '../models/auth-tokens';
import type { LoginPayload } from '../models/login-payload';
import type { RegisterPayload } from '../models/register-payload';
import type { PublicUser } from '../models/public-user';
import { SKIP_AUTH } from '../interceptors/skip-auth';

@Service()
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenStorage = inject(TokenStorage);
  private readonly authUrl = `${environment.apiUrl}/auth`;

  private readonly _currentUser = signal<PublicUser | null>(null);
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);
  private refreshInFlight$: Observable<AuthTokens> | null = null;

  private publicRequest() {
    return { context: new HttpContext().set(SKIP_AUTH, true) };
  }

  register(payload: RegisterPayload): Observable<void> {
    return this.http.post<void>(`${this.authUrl}/register`, payload, this.publicRequest());
  }

  login(payload: LoginPayload): Observable<PublicUser> {
    return this.http.post<AuthTokens>(`${this.authUrl}/login`, payload, this.publicRequest()).pipe(
      tap((tokens) => this.tokenStorage.saveTokens(tokens)),
      switchMap(() => this.loadCurrentUser()),
    );
  }

  logout(): Observable<void> {
    const refreshToken = this.tokenStorage.getRefreshToken();
    this.clearSession();

    if (refreshToken === null) {
      return of(undefined);
    }

    return this.http
      .post<void>(`${this.authUrl}/logout`, { refreshToken }, this.publicRequest())
      .pipe(catchError(() => of(undefined)));
  }

  loadCurrentUser(): Observable<PublicUser> {
    return this.http
      .get<PublicUser>(`${this.authUrl}/me`)
      .pipe(tap((user) => this._currentUser.set(user)));
  }

  refreshTokens(): Observable<AuthTokens> {
    if (this.refreshInFlight$ !== null) {
      return this.refreshInFlight$;
    }

    const refreshToken = this.tokenStorage.getRefreshToken();
    if (refreshToken === null) {
      return throwError(() => new Error('No refresh token'));
    }

    this.refreshInFlight$ = this.http
      .post<AuthTokens>(`${this.authUrl}/refresh`, { refreshToken }, this.publicRequest())
      .pipe(
        tap((tokens) => this.tokenStorage.saveTokens(tokens)),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  clearSession(): void {
    this.tokenStorage.clearTokens();
    this._currentUser.set(null);
  }

  restoreSession(): Observable<boolean> {
    if (this.isAuthenticated()) {
      return of(true);
    }
    if (this.tokenStorage.getRefreshToken() === null) {
      return of(false);
    }
    return this.loadCurrentUser().pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }
}
