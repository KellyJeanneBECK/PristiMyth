import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { catchError, Observable, switchMap, throwError } from 'rxjs';
import { inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { SKIP_AUTH } from './skip-auth';
import { TokenStorage } from '../services/token-storage';
import { AuthService } from '../services/auth-service';
import { Router } from '@angular/router';

function addBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ headers: req.headers.set('Authorization', `Bearer ${token}`) });
}

export const authInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const tokenStorage = inject(TokenStorage);
  const authService = inject(AuthService);
  const router = inject(Router);

  const endSession = (): void => {
    authService.clearSession();
    void router.navigateByUrl('/login');
  };

  if (req.context.get(SKIP_AUTH) || !req.url.startsWith(`${environment.apiUrl}/`)) {
    return next(req);
  }

  const token = tokenStorage.getAccessToken();
  if (token === null) {
    return next(req);
  }

  return next(addBearer(req, token)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      if (tokenStorage.getRefreshToken() === null) {
        endSession();
        return throwError(() => error);
      }

      const currentToken = tokenStorage.getAccessToken();
      if (currentToken !== null && currentToken !== token) {
        return next(addBearer(req, currentToken));
      }

      return authService.refreshTokens().pipe(
        catchError((refreshError: unknown) => {
          if (refreshError instanceof HttpErrorResponse && refreshError.status === 401) {
            endSession();
          }
          return throwError(() => refreshError);
        }),
        switchMap((tokens) => next(addBearer(req, tokens.accessToken))),
      );
    }),
  );
};
