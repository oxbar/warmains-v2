import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../notifications/toast.service';
import { toErrorMessage } from './api-error';

/** Surfaces server/network failures once, centrally. 4xx stay with the caller. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: unknown) => {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status === 0 || status >= 500) toast.error(toErrorMessage(error));
      return throwError(() => error);
    }),
  );
};
