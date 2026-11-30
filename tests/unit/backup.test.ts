import 'fake-indexeddb/auto';
import { strToU8, zipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import { BackupError, backupFileName, parseManifest, remapOutfit, remapPlanDay } from '../../src/domain/backup';
import { exportBackup, importBackup, readBackup } from '../../src/data/backup';
import { db } from '../../src/data/db';
import { ensureDefaultUsers } from '../../src/data/repositories/users';
import { startSession } from '../../src/data/session';

describe('respaldo: dominio', () => {
  it('rechaza archivos que no son respaldos o de una versión futura', () => {
    expect(() => parseManifest({ foo: 1 })).toThrow(BackupError);
    expect(() => parseManifest({ app: 'MIAUWFITS', format: 99, garments: [], images: [], outfits: [], wearLog: [] })).toThrow(
      /versión más nueva/,
    );
  });

  it('remapea outfits y quita piezas de prendas que no vinieron', () => {
    const o = { id: 9, name: 'X', items: [{ garmentId: 1, x: 0, y: 0, scale: 1, rotation: 0, z: 1 }, { garmentId: 5, x: 0, y: 0, scale: 1, rotation: 0, z: 2 }], isFavorite: 0 as const, source: 'MANUAL' as const, createdAt: 0, updatedAt: 0 };
    expect(remapOutfit(o, new Map([[1, 100]]))?.items.map((i) => i.garmentId)).toEqual([100]);
    expect(remapOutfit(o, new Map())).toBeNull();
  });

  it('un día del plan con prendas faltantes queda vacío y sin fijar', () => {
    const p = { id: 1, date: '2026-12-01', garmentIds: [1, 2], occasion: 'casual' as const, climate: null, locked: 1 as const, repeatedMain: false, reason: null, updatedAt: 0 };
    expect(remapPlanDay(p, new Map([[1, 10]]))).toMatchObject({ garmentIds: null, locked: 0 });
    expect(remapPlanDay(p, new Map([[1, 10], [2, 20]]))).toMatchObject({ garmentIds: [10, 20], locked: 1 });
  });

  it('nombre del archivo', () => {
    expect(backupFileName('Martín', '2026-11-30')).toBe('miauwfits-martin-2026-11-30.zip');
  });
});

describe('respaldo: exportar e importar', () => {
  beforeAll(async () => {
    await ensureDefaultUsers();
  });

  it('lo exportado por Gaby se importa en Martin con ids nuevos, fotos y relaciones', async () => {
    startSession(2);
    const img = await db.images.add({ userId: 2, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }), kind: 'CUTOUT', width: 10, height: 10, createdAt: 0 });
    const thumb = await db.images.add({ userId: 2, blob: new Blob([new Uint8Array([4, 5])], { type: 'image/webp' }), kind: 'THUMB', width: 2, height: 2, createdAt: 0 });
    const gid = await db.garments.add({
      userId: 2, name: 'Polera', category: 'top', climates: ['mild'], occasions: ['casual'], styles: [], seasons: ['spring'],
      formality: 2, warmth: 2, rainProof: false, pattern: 'plain', primaryColor: '#FFFFFF', secondaryColor: null, colorFamily: 'neutral',
      imageId: img, thumbId: thumb, createdAt: 0, updatedAt: 0, archived: 0,
    } as never);
    const oid = await db.outfits.add({ userId: 2, name: 'Domingo', items: [{ garmentId: gid, x: 0.5, y: 0.5, scale: 1, rotation: 0, z: 1 }], isFavorite: 1, source: 'MANUAL', createdAt: 0, updatedAt: 0 } as never);
    await db.wearLog.add({ userId: 2, date: '2026-11-29', outfitId: oid, garmentIds: [gid] } as never);

    const file = await exportBackup();
    expect(file.name).toMatch(/^miauwfits-gaby-\d{4}-\d{2}-\d{2}\.zip$/);

    startSession(1); // Martin, que ya tenía algo que será reemplazado
    await db.garments.add({ userId: 1, name: 'Vieja', imageId: 999, thumbId: 999, archived: 0 } as never);
    const preview = await readBackup(file);
    expect(preview.manifest.userName).toBe('Gaby');
    const result = await importBackup(preview);
    expect(result).toMatchObject({ garments: 1, outfits: 1, images: 2 });

    const mine = await db.garments.where('userId').equals(1).toArray();
    expect(mine.map((g) => g.name)).toEqual(['Polera']);
    expect(mine[0].id).not.toBe(gid);
    const myImage = await db.images.get(mine[0].imageId);
    expect(myImage?.userId).toBe(1);
    expect(new Uint8Array(await myImage!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    const [outfit] = await db.outfits.where('userId').equals(1).toArray();
    expect(outfit.items[0].garmentId).toBe(mine[0].id);
    expect(outfit.isFavorite).toBe(1);
    const [log] = await db.wearLog.where('userId').equals(1).toArray();
    expect(log).toMatchObject({ outfitId: outfit.id, garmentIds: [mine[0].id] });

    // Lo de Gaby no se tocó.
    expect(await db.garments.where('userId').equals(2).count()).toBe(1);
  });

  it('avisa si el .zip no es un respaldo', async () => {
    await expect(readBackup(new Blob([new Uint8Array([1, 2, 3])]))).rejects.toThrow(/No se pudo abrir/);
    const other = new Blob([zipSync({ 'hola.txt': strToU8('hola') })]);
    await expect(readBackup(other)).rejects.toThrow(/no es un respaldo/);
  });
});
