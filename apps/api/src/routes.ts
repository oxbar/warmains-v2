import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes.js';
import { characterRouter } from './modules/characters/character.routes.js';
import { gameRouter } from './modules/game/game.routes.js';

export const apiRouter: Router = Router();

apiRouter.get('/', (_req, res) => {
  res.json({
    name: 'Warmains API',
    version: 'v1',
    endpoints: ['/auth', '/characters', '/game'],
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/characters', characterRouter);
apiRouter.use('/game', gameRouter);
