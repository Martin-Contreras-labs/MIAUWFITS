import type { Garment } from './models/garment';
import type { Outfit, WearLog } from './models/outfit';
import type { PlanDay } from './models/plan';
import type { Preferences } from './engine/types';

/** Formato del archivo miauwfits.json dentro del .zip. Subir FORMAT si cambia de forma incompatible. */
export const BACKUP_FORMAT = 1;
export const MANIFEST_FILE = 'miauwfits.json';

export type ImageMeta = {
  id: number;
  kind: string;
  width: number;
  height: number;
  mime: string;
  /** Ruta dentro del .zip */
  file: string;
};

type Unowned<T> = Omit<T, 'userId'>;

export type BackupManifest = {
  app: 'MIAUWFITS';
  format: number;
  exportedAt: string;
  appVersion: string;
  userName: string;
  garments: Unowned<Garment>[];
  images: ImageMeta[];
  outfits: Unowned<Outfit>[];
  wearLog: Unowned<WearLog>[];
  weekPlans: Unowned<PlanDay>[];
  settings: { noRepeatDays?: number; prefs?: Preferences };
};

export class BackupError extends Error {}

const isArray = (v: unknown): v is unknown[] => Array.isArray(v);

/** Revisa que el JSON sea un respaldo de MIAUWFITS que esta versión entiende. */
export function parseManifest(json: unknown): BackupManifest {
  const m = json as Partial<BackupManifest> | null;
  if (!m || typeof m !== 'object' || m.app !== 'MIAUWFITS') {
    throw new BackupError('El archivo no es un respaldo de MIAUWFITS.');
  }
  if (typeof m.format !== 'number' || m.format > BACKUP_FORMAT) {
    throw new BackupError('El respaldo es de una versión más nueva de la app. Actualiza MIAUWFITS e inténtalo de nuevo.');
  }
  if (!isArray(m.garments) || !isArray(m.images) || !isArray(m.outfits) || !isArray(m.wearLog)) {
    throw new BackupError('El respaldo está incompleto o dañado.');
  }
  return {
    ...(m as BackupManifest),
    weekPlans: isArray(m.weekPlans) ? m.weekPlans : [],
    settings: m.settings ?? {},
  };
}

export const imageFileName = (id: number, mime: string) =>
  `images/${id}.${mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : 'webp'}`;

export type IdMap = Map<number, number>;

/** Prenda con sus imágenes apuntando a los nuevos ids. Null si falta la imagen principal. */
export function remapGarment(g: Unowned<Garment>, images: IdMap): Omit<Unowned<Garment>, 'id'> | null {
  const imageId = images.get(g.imageId);
  const thumbId = images.get(g.thumbId) ?? imageId;
  if (imageId === undefined || thumbId === undefined) return null;
  const { id: _old, ...rest } = g;
  void _old;
  const originalId = g.originalId !== undefined ? images.get(g.originalId) : undefined;
  return { ...rest, imageId, thumbId, originalId };
}

/** Outfit con prendas nuevas; quita las piezas cuya prenda no vino en el respaldo. Null si queda vacío. */
export function remapOutfit(o: Unowned<Outfit>, garments: IdMap): Omit<Unowned<Outfit>, 'id'> | null {
  const items = o.items
    .filter((i) => garments.has(i.garmentId))
    .map((i) => ({ ...i, garmentId: garments.get(i.garmentId)! }));
  if (items.length === 0) return null;
  const { id: _old, ...rest } = o;
  void _old;
  return { ...rest, items };
}

export function remapWearLog(l: Unowned<WearLog>, garments: IdMap, outfits: IdMap): Omit<Unowned<WearLog>, 'id'> | null {
  const garmentIds = l.garmentIds.filter((id) => garments.has(id)).map((id) => garments.get(id)!);
  if (garmentIds.length === 0) return null;
  const { id: _old, ...rest } = l;
  void _old;
  const outfitId = l.outfitId !== undefined ? outfits.get(l.outfitId) : undefined;
  return { ...rest, garmentIds, outfitId };
}

/** Día del plan; si falta alguna prenda, el día queda vacío para que la app lo vuelva a armar. */
export function remapPlanDay(p: Unowned<PlanDay>, garments: IdMap): Omit<Unowned<PlanDay>, 'id'> {
  const { id: _old, ...rest } = p;
  void _old;
  const complete = p.garmentIds?.every((id) => garments.has(id)) ?? false;
  return {
    ...rest,
    garmentIds: complete ? p.garmentIds!.map((id) => garments.get(id)!) : null,
    locked: complete ? p.locked : 0,
  };
}

export function backupFileName(userName: string, date: string): string {
  const safe = userName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase();
  return `miauwfits-${safe || 'respaldo'}-${date}.zip`;
}
