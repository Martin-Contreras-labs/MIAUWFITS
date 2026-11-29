import { normalizeZ } from '../../domain/collage';
import type { Outfit, OutfitDraft } from '../../domain/models/outfit';
import { db } from '../db';

export async function listOutfits(): Promise<Outfit[]> {
  const all = await db.outfits.toArray();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getOutfit(id: number): Promise<Outfit | undefined> {
  return db.outfits.get(id);
}

function clean(draft: OutfitDraft): OutfitDraft {
  return { name: draft.name.trim(), items: normalizeZ(draft.items), occasion: draft.occasion };
}

export async function createOutfit(draft: OutfitDraft, source: Outfit['source'] = 'MANUAL'): Promise<number> {
  const now = Date.now();
  const id = await db.outfits.add({ ...clean(draft), isFavorite: 0, source, createdAt: now, updatedAt: now } as Outfit);
  return id as number;
}

export async function updateOutfit(id: number, draft: OutfitDraft): Promise<void> {
  await db.outfits.update(id, { ...clean(draft), updatedAt: Date.now() });
}

export async function setFavorite(id: number, favorite: boolean): Promise<void> {
  await db.outfits.update(id, { isFavorite: favorite ? 1 : 0 });
}

/** Borra el outfit. El historial de uso se conserva (las prendas siguen contando como usadas). */
export async function deleteOutfit(id: number): Promise<void> {
  await db.outfits.delete(id);
}
