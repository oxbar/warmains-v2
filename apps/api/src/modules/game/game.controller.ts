import type { Request, Response } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import * as gameService from './game.service.js';
import type { DisplayIdParams, ItemQuery, ViewerItemQuery } from './game.schemas.js';

export const listItemsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await gameService.listItems('item', req.query as unknown as ItemQuery));
});

export const listGemsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await gameService.listItems('gem', req.query as unknown as ItemQuery));
});

export const listEnchantsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await gameService.listItems('enchant', req.query as unknown as ItemQuery));
});

export const resolveItemsHandler = asyncHandler(async (req: Request, res: Response) => {
  const { ids, category } = req.query as unknown as { ids: number[]; category?: 'item' | 'gem' | 'enchant' };
  res.json({ data: await gameService.findItemsByIds(ids, category) });
});

export const getItemHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await gameService.getItem(Number(req.params['itemId'])));
});

export const getTalentsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await gameService.getTalents(req.query['class'] as string | undefined) });
});

export const getGlyphsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await gameService.getGlyphs(req.query['class'] as string | undefined) });
});

export const getFacetsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await gameService.getFacets('item'));
});

export const resolveViewerDisplayIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const { itemId, displayId } = req.params as unknown as DisplayIdParams;
  const { slot, inventoryType } = req.query as unknown as ViewerItemQuery;

  // New callers provide the paperdoll slot. Resolve and validate the complete
  // [slot, displayId] pair against the live Zam metadata tree so the browser is
  // never handed a known-404 combination.
  if (slot !== undefined) {
    const resolved = await gameService.resolveViewerItem(itemId, displayId, slot, inventoryType);
    res.json({ data: resolved });
    return;
  }

  // Backwards compatibility for older clients that asked for id translation only.
  const newDisplayId = await gameService.resolveViewerDisplayId(itemId, displayId);
  res.json({
    data: {
      itemId,
      displayId,
      newDisplayId,
      translated: newDisplayId !== displayId,
      renderable: true,
    },
  });
});
