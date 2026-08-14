import type { Request, Response } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import * as service from './character.service.js';

export const listHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await service.listForOwner(req.user!.sub) });
});

export const createHandler = asyncHandler(async (req: Request, res: Response) => {
  const character = await service.create(req.user!.sub, req.user!.username, req.body);
  res.status(201).json({ data: character });
});

export const getHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await service.getById(req.params['id'] as string, req.user?.sub) });
});

export const getByNameHandler = asyncHandler(async (req: Request, res: Response) => {
  const character = await service.getByOwnerAndName(
    req.params['owner'] as string,
    req.params['name'] as string,
    req.user?.sub,
  );
  res.json({ data: character });
});

export const updateHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await service.update(req.params['id'] as string, req.user!.sub, req.body) });
});

export const deleteHandler = asyncHandler(async (req: Request, res: Response) => {
  await service.remove(req.params['id'] as string, req.user!.sub);
  res.status(204).send();
});

export const cloneHandler = asyncHandler(async (req: Request, res: Response) => {
  const character = await service.clone(
    req.params['id'] as string,
    req.user!.sub,
    req.user!.username,
    req.body.name,
  );
  res.status(201).json({ data: character });
});

export const searchHandler = asyncHandler(async (req: Request, res: Response) => {
  const { q, page, limit } = req.query as unknown as { q: string; page: number; limit: number };
  res.json(await service.search(q, page, limit));
});
