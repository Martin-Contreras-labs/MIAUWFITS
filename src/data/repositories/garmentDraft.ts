import type { GarmentDraft } from '../../domain/models/garment';
import type { EncodedImage } from '../imaging/image';
import type { PreparedImages } from '../imaging/garmentImages';
import { getSetting, mine, setSetting } from './settings';

/**
 * Prenda a medio agregar. Se guarda en el teléfono en cada paso, así que si Gaby sale de la pantalla
 * (toca el menú, cambia de app o el iPhone cierra la app) la retoma donde quedó.
 */
export type PendingGarment =
  | { step: 'review'; images: PreparedImages; original: EncodedImage; savedAt: number }
  | { step: 'failed'; original: EncodedImage; message: string; savedAt: number }
  | { step: 'details'; images: PreparedImages; draft: GarmentDraft; savedAt: number };

const KEY = 'garment.pending';

export const loadPendingGarment = () => getSetting<PendingGarment | null>(mine(KEY), null);

type WithoutTime<T> = T extends unknown ? Omit<T, 'savedAt'> : never;

export async function savePendingGarment(pending: WithoutTime<PendingGarment>, userKey = mine(KEY)): Promise<void> {
  await setSetting(userKey, { ...pending, savedAt: Date.now() });
}

export async function clearPendingGarment(): Promise<void> {
  await setSetting(mine(KEY), null);
}

/** Clave del usuario actual; se fija al empezar para no guardar en otra cuenta si cambia la sesión a mitad del recorte. */
export const pendingKey = () => mine(KEY);
