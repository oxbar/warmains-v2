import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const isAuthEndpoint = (url: string) => /\/auth\/(login|register|refresh|logout)$/.test(url);

/**
 * Attaches the bearer token and transparently retries a request once after a
 * silent refresh when the API answers 401.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const withToken = (token: string | null) =>
    token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(withToken(auth.accessToken())).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      if (!isUnauthorized || isAuthEndpoint(req.url)) return throwError(() => error);

      return from(auth.refresh()).pipe(
        switchMap((refreshed) =>
          refreshed ? next(withToken(auth.accessToken())) : throwError(() => error),
        ),
      );
    }),
  );
};
