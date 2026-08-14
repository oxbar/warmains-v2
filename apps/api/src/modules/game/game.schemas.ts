import { z } from 'zod';

export const itemQuerySchema = z.object({
  slot: z.string().trim().optional(),
  type: z.string().trim().optional(),
  quality: z.string().trim().optional(),
  faction: z.string().trim().optional(),
  search: z.string().trim().max(60).optional(),
  minItemLevel: z.coerce.number().int().min(0).optional(),
  maxItemLevel: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['itemLevel', 'name']).default('itemLevel'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const idsQuerySchema = z.object({
  ids: z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.split(',').map((v) => Number(v.trim())).filter((v) => Number.isFinite(v)))
    .refine((ids) => ids.length > 0 && ids.length <= 200, 'Provide between 1 and 200 ids'),
  category: z.enum(['item', 'gem', 'enchant']).optional(),
});

export type ItemQuery = z.infer<typeof itemQuerySchema>;

export const displayIdParamsSchema = z.object({
  itemId: z.coerce.number().int().positive(),
  displayId: z.coerce.number().int().nonnegative(),
});

export type DisplayIdParams = z.infer<typeof displayIdParamsSchema>;

export const viewerItemQuerySchema = z.object({
  slot: z.coerce.number().int().min(1).max(30).optional(),
  inventoryType: z.coerce.number().int().min(0).max(30).default(0),
});

export type ViewerItemQuery = z.infer<typeof viewerItemQuerySchema>;

