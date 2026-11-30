import type { Garment, GarmentDraft } from '../../domain/models/garment';
import { normalizeDraft } from '../../domain/models/garment';
import { db, type StoredImage } from '../db';
import { requireUserId } from '../session';
import type { PreparedImages } from '../imaging/garmentImages';

export async function listGarments(): Promise<Garment[]> {
  const all = await db.garments.where('userId').equals(requireUserId()).toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function countGarments(): Promise<number> {
  return db.garments.where('[userId+archived]').equals([requireUserId(), 0]).count();
}

/** Solo devuelve prendas del usuario con sesión. */
export async function getGarment(id: number): Promise<Garment | undefined> {
  const g = await db.garments.get(id);
  return g && g.userId === requireUserId() ? g : undefined;
}

export async function getImage(id: number): Promise<StoredImage | undefined> {
  return db.images.get(id);
}

async function storeImages(images: PreparedImages, now: number, userId: number) {
  const imageId = await db.images.add({ ...images.display, kind: images.kind, userId, createdAt: now } as StoredImage);
  const thumbId = await db.images.add({ ...images.thumb, kind: 'THUMB', userId, createdAt: now } as StoredImage);
  const originalId = images.original
    ? await db.images.add({ ...images.original, kind: 'ORIGINAL', userId, createdAt: now } as StoredImage)
    : undefined;
  return { imageId: imageId as number, thumbId: thumbId as number, originalId: originalId as number | undefined };
}

export async function createGarment(draft: GarmentDraft, images: PreparedImages): Promise<number> {
  const now = Date.now();
  const userId = requireUserId();
  return db.transaction('rw', db.garments, db.images, async () => {
    const ids = await storeImages(images, now, userId);
    const id = await db.garments.add({
      ...normalizeDraft(draft),
      userId,
      ...ids,
      createdAt: now,
      updatedAt: now,
      archived: 0,
    } as Garment);
    return id as number;
  });
}

/** Actualiza los datos y, si se entregan, reemplaza las imágenes (borrando las anteriores). */
export async function updateGarment(id: number, draft: GarmentDraft, images?: PreparedImages): Promise<void> {
  const now = Date.now();
  const userId = requireUserId();
  await db.transaction('rw', db.garments, db.images, async () => {
    const current = await db.garments.get(id);
    if (!current || current.userId !== userId) throw new Error('La prenda no existe');
    let imageChanges = {};
    if (images) {
      imageChanges = await storeImages(images, now, userId);
      const old = [current.imageId, current.thumbId, current.originalId].filter((x): x is number => x !== undefined);
      // Si la nueva imagen no trae original, se conserva el anterior.
      const keepOriginal = !images.original && current.originalId !== undefined;
      await db.images.bulkDelete(keepOriginal ? old.filter((x) => x !== current.originalId) : old);
      if (keepOriginal) imageChanges = { ...imageChanges, originalId: current.originalId };
    }
    await db.garments.update(id, { ...normalizeDraft(draft), ...imageChanges, updatedAt: now });
  });
}

export async function archiveGarment(id: number): Promise<void> {
  if (!(await getGarment(id))) return;
  await db.garments.update(id, { archived: 1, updatedAt: Date.now() });
}
