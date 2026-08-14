import { describe, expect, it } from 'vitest';
import { buildPage, escapeRegExp } from '../lib/pagination.js';

describe('pagination', () => {
  it('computes page metadata', () => {
    const page = buildPage([1, 2, 3], 42, 2, 10);
    expect(page.meta).toEqual({ page: 2, limit: 10, total: 42, pages: 5 });
  });

  it('always reports at least one page', () => {
    expect(buildPage([], 0, 1, 25).meta.pages).toBe(1);
  });

  it('escapes regular expression metacharacters', () => {
    expect(escapeRegExp('Ring of the (Kirin) *Tor*')).toBe('Ring of the \\(Kirin\\) \\*Tor\\*');
  });
});
