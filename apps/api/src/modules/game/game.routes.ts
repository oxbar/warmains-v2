import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { displayIdParamsSchema, idsQuerySchema, itemQuerySchema, viewerItemQuerySchema } from './game.schemas.js';
import {
  getFacetsHandler,
  getGlyphsHandler,
  getItemHandler,
  getTalentsHandler,
  listEnchantsHandler,
  listGemsHandler,
  listItemsHandler,
  resolveItemsHandler,
  resolveViewerDisplayIdHandler,
} from './game.controller.js';

export const gameRouter: Router = Router();

gameRouter.get(
  '/model-viewer/display-id/:itemId/:displayId',
  validate(displayIdParamsSchema, 'params'),
  validate(viewerItemQuerySchema, 'query'),
  resolveViewerDisplayIdHandler,
);
gameRouter.get('/items', validate(itemQuerySchema, 'query'), listItemsHandler);
gameRouter.get('/items/resolve', validate(idsQuerySchema, 'query'), resolveItemsHandler);
gameRouter.get('/items/facets', getFacetsHandler);
gameRouter.get('/items/:itemId', getItemHandler);
gameRouter.get('/gems', validate(itemQuerySchema, 'query'), listGemsHandler);
gameRouter.get('/enchants', validate(itemQuerySchema, 'query'), listEnchantsHandler);
gameRouter.get('/talents', getTalentsHandler);
gameRouter.get('/glyphs', getGlyphsHandler);
