import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '../config/app-config';
import type { Character, Page, PlayableClass, PlayableRace } from '../wow/wow.models';

export interface CreateCharacterPayload {
  name: string;
  class: PlayableClass;
  race?: PlayableRace | null;
  gender?: 'male' | 'female';
  description?: string;
}

export type CharacterPatch = Partial<
  Pick<
    Character,
    'race' | 'gender' | 'description' | 'spec' | 'talents' | 'talentPoints' | 'glyphs'
    | 'professions' | 'appearance' | 'equipment' | 'visibility'
  >
>;

export interface CharacterSummary {
  id: string;
  name: string;
  ownerName: string;
  class: PlayableClass;
  race: PlayableRace | null;
  spec: string | null;
  level: number;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class CharacterApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiBaseUrl}/characters`;

  list(): Observable<Character[]> {
    return this.http.get<{ data: Character[] }>(this.base).pipe(map((r) => r.data));
  }

  get(id: string): Observable<Character> {
    return this.http.get<{ data: Character }>(`${this.base}/${id}`).pipe(map((r) => r.data));
  }

  getByName(owner: string, name: string): Observable<Character> {
    return this.http
      .get<{ data: Character }>(`${this.base}/by-name/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateCharacterPayload): Observable<Character> {
    return this.http.post<{ data: Character }>(this.base, payload).pipe(map((r) => r.data));
  }

  update(id: string, patch: CharacterPatch): Observable<Character> {
    return this.http.patch<{ data: Character }>(`${this.base}/${id}`, patch).pipe(map((r) => r.data));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  clone(id: string, name: string): Observable<Character> {
    return this.http.post<{ data: Character }>(`${this.base}/${id}/clone`, { name }).pipe(map((r) => r.data));
  }

  search(term: string, page = 1, limit = 20): Observable<Page<CharacterSummary>> {
    const params = new HttpParams().set('q', term).set('page', page).set('limit', limit);
    return this.http.get<Page<CharacterSummary>>(`${this.base}/search`, { params });
  }
}
