import { Schema, model, type InferSchemaType } from 'mongoose';

export const EQUIPMENT_SLOTS = [
  'head', 'neck', 'shoulders', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet',
  'finger1', 'finger2', 'trinket1', 'trinket2', 'mainhand', 'offhand', 'ranged',
] as const;

export const PLAYABLE_CLASSES = [
  'deathknight', 'druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior',
] as const;

export const PLAYABLE_RACES = [
  'human', 'dwarf', 'nightelf', 'gnome', 'draenei', 'orc', 'undead', 'tauren', 'troll', 'bloodelf',
] as const;

/**
 * Equipment stores *references* (item ids) rather than item snapshots: the
 * items collection is the single source of truth, documents stay small and
 * a data fix propagates to every saved character.
 */
const equipmentSlotSchema = new Schema(
  {
    slot: { type: String, required: true, enum: EQUIPMENT_SLOTS },
    itemId: { type: Number, required: true },
    enchantId: { type: Number, default: null },
    gems: { type: [Number], default: [] },
  },
  { _id: false },
);

const appearanceSchema = new Schema(
  {
    skin: { type: Number, default: 0, min: 0, max: 20 },
    face: { type: Number, default: 0, min: 0, max: 20 },
    hairStyle: { type: Number, default: 0, min: 0, max: 20 },
    hairColor: { type: Number, default: 0, min: 0, max: 20 },
    facialStyle: { type: Number, default: 0, min: 0, max: 20 },
  },
  { _id: false },
);

const characterSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 12, match: /^[A-Za-z]+$/ },
    slug: { type: String, required: true, lowercase: true, index: true },
    class: { type: String, required: true, enum: PLAYABLE_CLASSES },
    race: { type: String, enum: [...PLAYABLE_RACES, null], default: null },
    gender: { type: String, enum: ['male', 'female'], default: 'male' },
    level: { type: Number, default: 80, min: 1, max: 80 },
    description: { type: String, default: '', maxlength: 255 },
    spec: { type: String, default: null },
    talents: { type: Map, of: Number, default: {} },
    talentPoints: { type: Map, of: Number, default: {} },
    glyphs: {
      major: { type: [Number], default: [] },
      minor: { type: [Number], default: [] },
    },
    professions: { type: [String], default: [] },
    appearance: { type: appearanceSchema, default: () => ({}) },
    equipment: { type: [equipmentSlotSchema], default: [] },
    visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, unknown>) {
        ret['id'] = String(ret['_id']);
        delete ret['_id'];
        delete ret['__v'];
        delete ret['owner'];
        return ret;
      },
    },
  },
);

characterSchema.index({ owner: 1, slug: 1 }, { unique: true });
characterSchema.index({ ownerName: 1, slug: 1 });
characterSchema.index({ name: 'text', ownerName: 'text' });

export type CharacterAttributes = InferSchemaType<typeof characterSchema>;
export const Character = model<CharacterAttributes>('Character', characterSchema);
