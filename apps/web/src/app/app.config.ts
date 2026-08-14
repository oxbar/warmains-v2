import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { APP_CONFIG, loadRuntimeConfig, runtimeConfig } from './core/config/app-config';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/auth/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor])),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    { provide: APP_CONFIG, useFactory: () => runtimeConfig.value },
    // 1. runtime config must exist before anything injects APP_CONFIG…
    provideAppInitializer(() => loadRuntimeConfig()),
    // 2. …then we try to revive the session from the refresh cookie.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
