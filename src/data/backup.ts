import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import {
  BACKUP_FORMAT,
  BackupError,
  MANIFEST_FILE,
  backupFileName,
  imageFileName,
  parseManifest,
  remapGarment,
  remapOutfit,
  remapPlanDay,
  remapWearLog,
  type BackupManifest,
  type IdMap,
  type ImageMeta,
} from '../domain/backup';
import type { Garment } from '../domain/models/garment';
import type { Outfit, WearLog } from '../domain/models/outfit';
import type { PlanDay } from '../domain/models/plan';
import { localISODate } from '../domain/usage';
import { db, type ImageKind, type StoredImage } from './db';
import { getNoRepeatDays, getPreferences, setNoRepeatDays, setPreferences } from './repositories/settings';
import { getUser } from './repositories/users';
import { requireUserId } from './session';

const strip = <T extends { userId: number }>({ userId: _u, ...rest }: T): Omit<T, 'userId'> => {
  void _u;
  return rest;
};

/** Crea el .zip con los datos y fotos del usuario con sesión. */
export async function exportBackup(): Promise<File> {
  const uid = requireUserId();
  const user = await getUser(uid);
  const [garments, images, outfits, wearLog, weekPlans] = await Promise.all([
    db.garments.where('userId').equals(uid).toArray(),
    db.images.where('userId').equals(uid).toArray(),
    db.outfits.where('userId').equals(uid).toArray(),
    db.wearLog.where('userId').equals(uid).toArray(),
    db.weekPlans.where('userId').equals(uid).toArray(),
  ]);

  const files: Zippable = {};
  const metas: ImageMeta[] = [];
  for (const img of images) {
    const mime = img.blob.type || 'image/webp';
    const file = imageFileName(img.id, mime);
    // Las fotos ya vienen comprimidas: se guardan sin volver a comprimir (level 0) para que sea rápido.
    files[file] = [new Uint8Array(await img.blob.arrayBuffer()), { level: 0 }];
    metas.push({ id: img.id, kind: img.kind, width: img.width, height: img.height, mime, file });
  }

  const manifest: BackupManifest = {
    app: 'MIAUWFITS',
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    appVersion: __APP_VERSION__,
    userName: user?.name ?? '',
    garments: garments.map(strip),
    images: metas,
    outfits: outfits.map(strip),
    wearLog: wearLog.map(strip),
    weekPlans: weekPlans.map(strip),
    settings: { repeatWindow: await getNoRepeatDays(), prefs: await getPreferences() },
  };
  files[MANIFEST_FILE] = strToU8(JSON.stringify(manifest));

  const zip = zipSync(files, { level: 6 });
  return new File([zip as Uint8Array<ArrayBuffer>], backupFileName(user?.name ?? 'respaldo', localISODate()), { type: 'application/zip' });
}

export type BackupPreview = { manifest: BackupManifest; entries: Record<string, Uint8Array> };

/** Lee y valida el .zip sin tocar la base. */
export async function readBackup(file: Blob): Promise<BackupPreview> {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new BackupError('No se pudo abrir el archivo. Elige un .zip exportado desde MIAUWFITS.');
  }
  const raw = entries[MANIFEST_FILE];
  if (!raw) throw new BackupError('El archivo no es un respaldo de MIAUWFITS.');
  let json: unknown;
  try {
    json = JSON.parse(strFromU8(raw));
  } catch {
    throw new BackupError('El respaldo está dañado.');
  }
  return { manifest: parseManifest(json), entries };
}

export type ImportResult = { garments: number; outfits: number; days: number; images: number };

/** Reemplaza el armario del usuario con sesión por el del respaldo. */
export async function importBackup({ manifest, entries }: BackupPreview): Promise<ImportResult> {
  const uid = requireUserId();
  const now = Date.now();
  let days = 0;

  await db.transaction('rw', [db.garments, db.images, db.outfits, db.wearLog, db.weekPlans, db.settings], async () => {
    await Promise.all([
      db.garments.where('userId').equals(uid).delete(),
      db.images.where('userId').equals(uid).delete(),
      db.outfits.where('userId').equals(uid).delete(),
      db.wearLog.where('userId').equals(uid).delete(),
      db.weekPlans.where('userId').equals(uid).delete(),
    ]);

    const images: IdMap = new Map();
    for (const meta of manifest.images) {
      const bytes = entries[meta.file];
      if (!bytes) continue;
      const id = await db.images.add({
        userId: uid,
        blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: meta.mime }),
        kind: meta.kind as ImageKind,
        width: meta.width,
        height: meta.height,
        createdAt: now,
      } as StoredImage);
      images.set(meta.id, id as number);
    }

    const garments: IdMap = new Map();
    for (const g of manifest.garments) {
      const mapped = remapGarment(g, images);
      if (!mapped) continue;
      const id = await db.garments.add({ ...mapped, userId: uid } as Garment);
      garments.set(g.id, id as number);
    }

    const outfits: IdMap = new Map();
    for (const o of manifest.outfits) {
      const mapped = remapOutfit(o, garments);
      if (!mapped) continue;
      const id = await db.outfits.add({ ...mapped, userId: uid } as Outfit);
      outfits.set(o.id, id as number);
    }

    for (const l of manifest.wearLog) {
      const mapped = remapWearLog(l, garments, outfits);
      if (mapped) await db.wearLog.add({ ...mapped, userId: uid } as WearLog);
    }

    for (const p of manifest.weekPlans) {
      await db.weekPlans.add({ ...remapPlanDay(p, garments), userId: uid } as PlanDay);
      days++;
    }

    const s = manifest.settings;
    // Los respaldos antiguos traen `noRepeatDays` (4 o 5 obligatorio): se ignora.
    if (typeof s.repeatWindow === 'number') await setNoRepeatDays(s.repeatWindow);
    if (s.prefs && typeof s.prefs === 'object') await setPreferences(s.prefs);
  });

  return {
    garments: await db.garments.where('userId').equals(uid).count(),
    outfits: await db.outfits.where('userId').equals(uid).count(),
    images: await db.images.where('userId').equals(uid).count(),
    days,
  };
}

/** Comparte (iPhone: "Guardar en Archivos") o descarga el archivo. */
export async function deliverFile(file: File): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // Si compartir falla, se descarga.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return 'downloaded';
}
