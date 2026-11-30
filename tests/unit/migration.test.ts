import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { LEGACY_OWNER_ID, MiauwfitsDB } from '../../src/data/db';

describe('migración a armarios separados (versión 3)', () => {
  it('lo que existía antes de los usuarios queda en la cuenta de Gaby', async () => {
    // Base como la tienen hoy los teléfonos: versión 1, sin userId.
    const old = new Dexie('miauwfits');
    old.version(1).stores({
      garments: '++id, category, *climates, *occasions, *styles, *seasons, colorFamily, archived, createdAt',
      images: '++id, kind',
      outfits: '++id, isFavorite, occasion, createdAt',
      weekPlan: '&date, outfitId',
      wearLog: '++id, date, outfitId, *garmentIds',
      weatherCache: '&date',
      settings: '&key',
    });
    await old.table('garments').add({ name: 'Polera', archived: 0, climates: [], occasions: [], styles: [], seasons: [] });
    await old.table('images').add({ kind: 'THUMB' });
    await old.table('outfits').add({ name: 'Domingo', isFavorite: 0, items: [] });
    await old.table('wearLog').add({ date: '2026-11-29', garmentIds: [1] });
    old.close();

    const db = new MiauwfitsDB();
    await db.open();
    expect(db.verno).toBe(4);
    expect(await db.weekPlans.count()).toBe(0);
    expect(LEGACY_OWNER_ID).toBe(2);
    for (const table of [db.garments, db.images, db.outfits, db.wearLog]) {
      const rows = await table.toArray();
      expect(rows).toHaveLength(1);
      expect(rows[0].userId).toBe(2);
    }
    expect(await db.garments.where('[userId+archived]').equals([2, 0]).count()).toBe(1);
    expect(await db.garments.where('[userId+archived]').equals([1, 0]).count()).toBe(0);
    db.close();
  });
});
