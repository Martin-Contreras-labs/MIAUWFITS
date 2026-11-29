import Dexie, { type EntityTable } from 'dexie';
import type { Garment } from '../domain/models/garment';
import type { Outfit, WearLog } from '../domain/models/outfit';

export type ImageKind = 'ORIGINAL' | 'CUTOUT' | 'USER_CUTOUT' | 'THUMB';

export type StoredImage = {
  id: number;
  blob: Blob;
  kind: ImageKind;
  width: number;
  height: number;
  createdAt: number;
};

/**
 * Base local de MIAUWFITS (IndexedDB). El esquema completo de docs/ARCHITECTURE.md se declara
 * desde la versión 1 para no tener que migrar cuando lleguen outfits, plan semanal y uso.
 */
export class MiauwfitsDB extends Dexie {
  garments!: EntityTable<Garment, 'id'>;
  images!: EntityTable<StoredImage, 'id'>;
  outfits!: EntityTable<Outfit, 'id'>;
  wearLog!: EntityTable<WearLog, 'id'>;

  constructor() {
    super('miauwfits');
    this.version(1).stores({
      garments: '++id, category, *climates, *occasions, *styles, *seasons, colorFamily, archived, createdAt',
      images: '++id, kind',
      outfits: '++id, isFavorite, occasion, createdAt',
      weekPlan: '&date, outfitId',
      wearLog: '++id, date, outfitId, *garmentIds',
      weatherCache: '&date',
      settings: '&key',
    });
  }
}

export const db = new MiauwfitsDB();
