import { z } from 'zod';
import { EQUIPMENT_SLOTS, PLAYABLE_CLASSES, PLAYABLE_RACES } from './character.model.js';

const name = z
  .string()
  .trim()
  .min(2, 'Name must be between 2 and 12 characters')
  .max(12, 'Name must be between 2 and 12 characters')
  .regex(/^[A-Za-z]+$/, 'Use letters only for a character name');

export const createCharacterSchema = z.object({
  name,
  class: z.enum(PLAYABLE_CLASSES),
  race: z.enum(PLAYABLE_RACES).nullish(),
  gender: z.enum(['male', 'female']).default('male'),
  description: z.string().trim().max(255).default(''),
});

const equipmentSlotSchema = z.object({
  slot: z.enum(EQUIPMENT_SLOTS),
  itemId: z.number().int().positive(),
  enchantId: z.number().int().positive().nullable().default(null),
  gems: z.array(z.number().int().positive()).max(3).default([]),
});

export const updateCharacterSchema = z
  .object({
    race: z.enum(PLAYABLE_RACES).nullish(),
    gender: z.enum(['male', 'female']).optional(),
    description: z.string().trim().max(255).optional(),
    spec: z.string().trim().max(40).nullish(),
    talents: z.record(z.string(), z.number().int().min(0).max(5)).optional(),
    talentPoints: z.record(z.string(), z.number().int().min(0).max(71)).optional(),
    glyphs: z
      .object({
        major: z.array(z.number().int()).max(3).default([]),
        minor: z.array(z.number().int()).max(3).default([]),
      })
      .optional(),
    professions: z.array(z.string().trim()).max(2).optional(),
    appearance: z
      .object({
        skin: z.number().int().min(0).max(20),
        face: z.number().int().min(0).max(20),
        hairStyle: z.number().int().min(0).max(20),
        hairColor: z.number().int().min(0).max(20),
        facialStyle: z.number().int().min(0).max(20),
      })
      .partial()
      .optional(),
    equipment: z.array(equipmentSlotSchema).max(EQUIPMENT_SLOTS.length).optional(),
    visibility: z.enum(['public', 'private']).optional(),
  })
  .strict();

export const cloneCharacterSchema = z.object({ name });

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Type something to search').max(40),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;
export type UpdateCharacterInput = z.infer<typeof updateCharacterSchema>;
