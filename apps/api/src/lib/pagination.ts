export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export const buildPage = <T>(data: T[], total: number, page: number, limit: number): Page<T> => ({
  data,
  meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
});

/** Escapes user input before it is used inside a RegExp query. */
export const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
