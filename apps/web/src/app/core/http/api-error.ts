import { HttpErrorResponse } from '@angular/common/http';

interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: { field: string; message: string }[] };
}

/** Turns any thrown value into a message safe to show in the UI. */
export function toErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Cannot reach the server. Is the API running?';
    const body = error.error as ApiErrorBody | string | null;
    if (typeof body === 'string' && body.trim()) return body;
    const details = typeof body === 'object' ? body?.error?.details : undefined;
    if (details?.length) return details.map((d) => d.message).join(' · ');
    const message = typeof body === 'object' ? body?.error?.message : undefined;
    if (message) return message;
    return `Request failed (${error.status})`;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
