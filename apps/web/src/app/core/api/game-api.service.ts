import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, of } from 'rxjs';
import { map, shareReplay, tap } from 'rxjs/operators';
import { APP_CONFIG } from '../config/app-config';
import type { Glyph, Page, PlayableClass, TalentTree, WowItem } from '../wow/wow.models';

export interface ItemQuery {
  slot?: string;
  type?: string;
  quality?: string;
  faction?: string;
  search?: string;
  minItemLevel?: number;
  maxItemLevel?: number;
  sort?: 'itemLevel' | 'name';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class GameApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiBaseUrl}/game`;

  /** Reference data barely changes, so it is cached for the session. */
  private readonly talentCache = new Map<string, Observable<TalentTree>>();
  private readonly glyphCache = new Map<string, Observable<Glyph[]>>();
  private readonly itemCache = new Map<number, WowItem>();

  items(query: ItemQuery): Observable<Page<WowItem>> {
    return this.http
      .get<Page<WowItem>>(`${this.base}/items`, { params: this.toParams(query) })
      .pipe(tap((page) => this.cache(page.data)));
  }

  gems(query: ItemQuery): Observable<Page<WowItem>> {
    return this.http
      .get<Page<WowItem>>(`${this.base}/gems`, { params: this.toParams(query) })
      .pipe(tap((page) => this.cache(page.data)));
  }

  enchants(query: ItemQuery): Observable<Page<WowItem>> {
    return this.http
      .get<Page<WowItem>>(`${this.base}/enchants`, { params: this.toParams(query) })
      .pipe(tap((page) => this.cache(page.data)));
  }

  /** Bulk-resolves saved ids, skipping anything already in the session cache. */
  resolve(ids: number[]): Observable<WowItem[]> {
    const unique = [...new Set(ids)].filter((id) => Number.isFinite(id) && id > 0);
    const missing = unique.filter((id) => !this.itemCache.has(id));
    const cached = unique.map((id) => this.itemCache.get(id)).filter((i): i is WowItem => !!i);

    if (missing.length === 0) return of(cached);

    return this.http
      .get<{ data: WowItem[] }>(`${this.base}/items/resolve`, {
        params: new HttpParams().set('ids', missing.join(',')),
      })
      .pipe(
        tap((response) => this.cache(response.data)),
        map((response) => [...cached, ...response.data]),
      );
  }

  cached(id: number): WowItem | undefined {
    return this.itemCache.get(id);
  }

  talents(playableClass: PlayableClass): Observable<TalentTree> {
    const cachedRequest = this.talentCache.get(playableClass);
    if (cachedRequest) return cachedRequest;

    const request = this.http
      .get<{ data: TalentTree[] }>(`${this.base}/talents`, {
        params: new HttpParams().set('class', playableClass),
      })
      .pipe(
        map((response) => response.data[0] as TalentTree),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    this.talentCache.set(playableClass, request);
    return request;
  }

  glyphs(playableClass: PlayableClass): Observable<Glyph[]> {
    const cachedRequest = this.glyphCache.get(playableClass);
    if (cachedRequest) return cachedRequest;

    const request = this.http
      .get<{ data: Glyph[] }>(`${this.base}/glyphs`, {
        params: new HttpParams().set('class', playableClass),
      })
      .pipe(
        map((response) => response.data),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    this.glyphCache.set(playableClass, request);
    return request;
  }

  private cache(items: WowItem[]) {
    for (const item of items) this.itemCache.set(item.itemId, item);
  }

  private toParams(query: ItemQuery): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
