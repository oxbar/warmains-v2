import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import {
  cloneCharacterSchema,
  createCharacterSchema,
  searchQuerySchema,
  updateCharacterSchema,
} from './character.schemas.js';
import {
  cloneHandler,
  createHandler,
  deleteHandler,
  getByNameHandler,
  getHandler,
  listHandler,
  searchHandler,
  updateHandler,
} from './character.controller.js';

export const characterRouter: Router = Router();

// Public / read-only
characterRouter.get('/search', validate(searchQuerySchema, 'query'), searchHandler);
characterRouter.get('/by-name/:owner/:name', optionalAuthenticate, getByNameHandler);

// Owner scoped
characterRouter.get('/', authenticate, listHandler);
characterRouter.post('/', authenticate, validate(createCharacterSchema), createHandler);
characterRouter.get('/:id', optionalAuthenticate, getHandler);
characterRouter.patch('/:id', authenticate, validate(updateCharacterSchema), updateHandler);
characterRouter.delete('/:id', authenticate, deleteHandler);
characterRouter.post('/:id/clone', authenticate, validate(cloneCharacterSchema), cloneHandler);
