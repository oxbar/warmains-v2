import { Schema, model, type InferSchemaType } from 'mongoose';

const jsonTransform = {
  virtuals: false,
  versionKey: false,
  transform(_doc: unknown, ret: Record<string, unknown>) {
    delete ret['_id'];
    delete ret['__v'];
    return ret;
  },
};

/**
 * A single collection holds gear, gems and enchants. They share the same
 * shape and are always queried by `category`, which keeps the client model
 * (and the planner's item picker) uniform.
 */
const itemSchema = new Schema(
  {
    itemId: { type: Number, required: true, index: true },
    name: { type: String, required: true },
    slot: { type: String, required: true, index: true },
    // Every paperdoll slot the entry is valid for. A one-hand sword is
    // ["OneHand", "MainHand", "OffHand"]; an armour kit covers several slots.
    slots: { type: [String], default: [], index: true },
    category: { type: String, required: true, enum: ['item', 'gem', 'enchant'], index: true },
    itemLevel: { type: Number, default: 0, index: true },
    quality: { type: String, default: 'Common' },
    type: { type: String, default: 'None', index: true },
    faction: { type: String, default: 'Neutral' },
    bind: { type: String, default: null },
    unique: { type: Boolean, default: false },
    iconPath: { type: String, default: 'inv_misc_questionmark' },
    displayId: { type: Number, default: 0 },
    displaySlot: { type: Number, default: 0 },
    stats: { type: Schema.Types.Mixed, default: {} },
    socketColors: { type: [String], default: [] },
    socketBonus: { type: Schema.Types.Mixed, default: null },
    requirements: { type: String, default: null },
    enchantId: { type: Number, default: null },
    specialEffects: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: false, toJSON: jsonTransform },
);

itemSchema.index({ category: 1, slots: 1, itemLevel: -1 });
itemSchema.index({ name: 'text' });
itemSchema.index({ category: 1, itemId: 1 }, { unique: true });

const talentSchema = new Schema(
  {
    class: { type: String, required: true, unique: true },
    trees: { type: Schema.Types.Mixed, required: true },
    talents: { type: [Schema.Types.Mixed], default: [] },
  },
  { toJSON: jsonTransform },
);

const glyphSchema = new Schema(
  {
    glyphId: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    icon: { type: String, default: '' },
    type: { type: Number, default: 1 },
    kind: { type: String, enum: ['major', 'minor'], default: 'major', index: true },
    class: { type: String, default: null, index: true },
    skill: { type: Number, default: 0 },
  },
  { toJSON: jsonTransform },
);

export type ItemAttributes = InferSchemaType<typeof itemSchema>;
export type TalentTreeAttributes = InferSchemaType<typeof talentSchema>;
export type GlyphAttributes = InferSchemaType<typeof glyphSchema>;

export const Item = model<ItemAttributes>('Item', itemSchema);
export const TalentTree = model<TalentTreeAttributes>('TalentTree', talentSchema);
export const Glyph = model<GlyphAttributes>('Glyph', glyphSchema);
