import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '../config/app-config';
import type { AuthResponse, AuthUser, LoginPayload, RegisterPayload } from './auth.models';

/**
 * Access tokens live in memory only; the refresh token is an httpOnly cookie
 * issued by the API. Nothing sensitive is written to localStorage.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(APP_CONFIG).apiBaseUrl;

  private readonly currentUser = signal<AuthUser | null>(null);
  private readonly token = signal<string | null>(null);
  private readonly restored = signal(false);
  private inFlightRefresh: Promise<boolean> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isReady = this.restored.asReadonly();

  accessToken(): string | null {
    return this.token();
  }

  async register(payload: RegisterPayload): Promise<void> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${this.baseUrl}/auth/register`, payload, { withCredentials: true }),
    );
    this.apply(response);
  }

  async login(payload: LoginPayload): Promise<void> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, payload, { withCredentials: true }),
    );
    this.apply(response);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.baseUrl}/auth/logout`, {}, { withCredentials: true }));
    } finally {
      this.clear();
    }
  }

  /** Exchanges the refresh cookie for a new access token; deduplicates concurrent calls. */
  refresh(): Promise<boolean> {
    this.inFlightRefresh ??= firstValueFrom(
      this.http.post<AuthResponse>(`${this.baseUrl}/auth/refresh`, {}, { withCredentials: true }),
    )
      .then((response) => {
        this.apply(response);
        return true;
      })
      .catch(() => {
        this.clear();
        return false;
      })
      .finally(() => {
        this.inFlightRefresh = null;
      });

    return this.inFlightRefresh;
  }

  /** Called once at bootstrap so a page reload keeps the session. */
  async restoreSession(): Promise<void> {
    await this.refresh();
    this.restored.set(true);
  }

  private apply(response: AuthResponse) {
    this.token.set(response.accessToken);
    this.currentUser.set(response.user);
  }

  private clear() {
    this.token.set(null);
    this.currentUser.set(null);
  }
}
