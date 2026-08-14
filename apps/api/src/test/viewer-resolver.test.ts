import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env['JWT_SECRET'] ??= 'test-secret-value-1234567890abcd';
process.env['WOTLK_DISPLAY_ID_API_URL'] = 'https://translator.example/api/items';
process.env['DISPLAY_ID_FALLBACK_ITEM_URL'] = 'https://fallback.example/item';
process.env['MODEL_VIEWER_CDN_URL'] = 'https://cdn.example/modelviewer/live';

let resolveViewerItem: typeof import('../modules/game/game.service.js').resolveViewerItem;

beforeAll(async () => {
  ({ resolveViewerItem } = await import('../modules/game/game.service.js'));
});

beforeEach(() => {
  vi.restoreAllMocks();
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('model viewer item resolver', () => {
  it('keeps a translated weapon on legacy slot 16 when that is where metadata exists', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/meta/armor/16/64334.json')) return json({}, 404);
      if (url.endsWith('/meta/item/64334.json')) return json({}, 404);
      if (url.endsWith('/api/items/50429/64334')) return json({ data: { newDisplayId: 691764 } });
      if (url.endsWith('/meta/armor/16/691764.json')) return json({ ok: true });
      return json({}, 404);
    }));

    const result = await resolveViewerItem(50429, 64334, 16, 17);
    expect(result).toMatchObject({
      itemId: 50429,
      newSlot: 16,
      newDisplayId: 691764,
      renderable: true,
      source: 'translated',
    });
  });

  it('moves an old main-hand id to slot 21 only when the new item metadata exists', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/meta/armor/16/20379.json')) return json({}, 404);
      if (url.endsWith('/meta/item/20379.json')) return json({ ok: true });
      return json({}, 404);
    }));

    const result = await resolveViewerItem(2042, 20379, 16, 13);
    expect(result).toMatchObject({
      newSlot: 21,
      newDisplayId: 20379,
      renderable: true,
      source: 'original',
    });
  });

  it('recovers catalogue rows with displayId=0 from the item fallback', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/item/99999')) {
        return new Response('<script>window.item={displayId: 77777}</script>', { status: 200 });
      }
      if (url.endsWith('/meta/armor/1/77777.json')) return json({ ok: true });
      return json({}, 404);
    }));

    const result = await resolveViewerItem(99999, 0, 1, 0);
    expect(result).toMatchObject({
      newSlot: 1,
      newDisplayId: 77777,
      renderable: true,
      source: 'fallback',
    });
  });

  it('marks a missing model non-renderable instead of passing a known 404 to the browser', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 404)));

    const result = await resolveViewerItem(99998, 12345, 3, 3);
    expect(result.renderable).toBe(false);
    expect(result.source).toBe('unavailable');
  });
});
