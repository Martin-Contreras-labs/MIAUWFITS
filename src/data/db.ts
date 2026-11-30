import Dexie, { type EntityTable } from 'dexie';
import type { Garment } from '../domain/models/garment';
import type { Outfit, WearLog } from '../domain/models/outfit';
import type { User } from '../domain/models/user';
import type { PlanDay } from '../domain/models/plan';
import type { WeatherDay } from '../domain/weather';

export type ImageKind = 'ORIGINAL' | 'CUTOUT' | 'USER_CUTOUT' | 'THUMB';

export type StoredImage = {
  id: number;
  userId: number;
  blob: Blob;
  kind: ImageKind;
  width: number;
  height: number;
  createdAt: number;
};

/** Un día del pronóstico guardado. `currentC` solo viene en el día de la consulta. */
export type WeatherCacheRow = WeatherDay & { lat: number; lon: number; fetchedAt: number; currentC?: number | null };

export type SettingRow = { key: string; value: unknown };

/**
 * Base local de MIAUWFITS (IndexedDB). El esquema completo de docs/ARCHITECTURE.md se declara
 * desde la versión 1 para no tener que migrar cuando lleguen outfits, plan semanal y uso.
 */
/** Dueña de los datos creados antes de que existieran usuarios. */
export const LEGACY_OWNER_ID = 2;

export class MiauwfitsDB extends Dexie {
  garments!: EntityTable<Garment, 'id'>;
  images!: EntityTable<StoredImage, 'id'>;
  outfits!: EntityTable<Outfit, 'id'>;
  wearLog!: EntityTable<WearLog, 'id'>;
  weatherCache!: EntityTable<WeatherCacheRow, 'date'>;
  settings!: EntityTable<SettingRow, 'key'>;
  users!: EntityTable<User, 'id'>;
  weekPlans!: EntityTable<PlanDay, 'id'>;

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
    // Fase 5: usuarios. Las cuentas iniciales se crean con ensureDefaultUsers().
    this.version(2).stores({
      users: '++id, &nameKey',
    });
    // Armarios separados: cada prenda, imagen, outfit y registro de uso es de un usuario.
    // Lo que existía antes de los usuarios queda para Gaby (id 2), la usuaria principal.
    this.version(3)
      .stores({
        garments: '++id, userId, [userId+archived], category, *climates, *occasions, *styles, *seasons, colorFamily, archived, createdAt',
        images: '++id, userId, kind',
        outfits: '++id, userId, isFavorite, occasion, createdAt',
        wearLog: '++id, userId, date, outfitId, *garmentIds',
      })
      .upgrade(async (tx) => {
        for (const table of ['garments', 'images', 'outfits', 'wearLog']) {
          await tx
            .table(table)
            .toCollection()
            .modify((row: { userId?: number }) => {
              row.userId ??= LEGACY_OWNER_ID;
            });
        }
      });
    // Fase 6: plan semanal por usuario. Reemplaza la tabla weekPlan (vacía, clave solo por fecha).
    this.version(4).stores({
      weekPlan: null,
      weekPlans: '++id, &[userId+date], userId, date',
    });
  }
}

export const db = new MiauwfitsDB();
