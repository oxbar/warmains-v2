import { HttpError } from '../../lib/http-error.js';
import { buildPage, escapeRegExp } from '../../lib/pagination.js';
import { Character } from './character.model.js';
import type { CreateCharacterInput, UpdateCharacterInput } from './character.schemas.js';

const slugify = (value: string) => value.trim().toLowerCase();

export async function listForOwner(ownerId: string) {
  return Character.find({ owner: ownerId }).sort({ updatedAt: -1 });
}

export async function create(ownerId: string, ownerName: string, input: CreateCharacterInput) {
  const slug = slugify(input.name);
  const exists = await Character.exists({ owner: ownerId, slug });
  if (exists) throw HttpError.conflict(`You already have a character named ${input.name}`);

  return Character.create({ ...input, owner: ownerId, ownerName, slug });
}

export async function getById(id: string, requesterId?: string) {
  const character = await Character.findById(id);
  if (!character) throw HttpError.notFound('Character not found');
  if (character.visibility === 'private' && String(character.owner) !== requesterId) {
    throw HttpError.notFound('Character not found');
  }
  return character;
}

export async function getByOwnerAndName(ownerName: string, name: string, requesterId?: string) {
  const character = await Character.findOne({ ownerName: ownerName.toLowerCase(), slug: slugify(name) });
  if (!character) throw HttpError.notFound('Character not found');
  if (character.visibility === 'private' && String(character.owner) !== requesterId) {
    throw HttpError.notFound('Character not found');
  }
  return character;
}

async function getOwned(id: string, ownerId: string) {
  const character = await Character.findById(id);
  if (!character) throw HttpError.notFound('Character not found');
  if (String(character.owner) !== ownerId) throw HttpError.forbidden('This character belongs to someone else');
  return character;
}

export async function update(id: string, ownerId: string, patch: UpdateCharacterInput) {
  const character = await getOwned(id, ownerId);
  character.set(patch);
  await character.save();
  return character;
}

export async function remove(id: string, ownerId: string) {
  const character = await getOwned(id, ownerId);
  await character.deleteOne();
}

/** "Export" in the legacy app: copies a build into the requester's roster. */
export async function clone(id: string, ownerId: string, ownerName: string, newName: string) {
  const source = await getById(id, ownerId);
  const slug = slugify(newName);
  if (await Character.exists({ owner: ownerId, slug })) {
    throw HttpError.conflict(`You already have a character named ${newName}`);
  }

  const snapshot = source.toObject();
  return Character.create({
    owner: ownerId,
    ownerName,
    name: newName,
    slug,
    class: snapshot.class,
    race: snapshot.race,
    gender: snapshot.gender,
    description: '',
    spec: snapshot.spec,
    talents: snapshot.talents,
    talentPoints: snapshot.talentPoints,
    glyphs: snapshot.glyphs,
    professions: snapshot.professions,
    appearance: snapshot.appearance,
    equipment: snapshot.equipment,
    visibility: snapshot.visibility,
  });
}

export async function search(term: string, page: number, limit: number) {
  const regex = { $regex: escapeRegExp(term), $options: 'i' };
  const filter = {
    visibility: 'public' as const,
    $or: [{ name: regex }, { ownerName: regex }, { class: regex }, { spec: regex }],
  };

  const [data, total] = await Promise.all([
    Character.find(filter)
      .select('name ownerName class race spec level updatedAt')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Character.countDocuments(filter),
  ]);

  return buildPage(data, total, page, limit);
}
