import { DEFAULT_NO_REPEAT_DAYS, normalizeNoRepeatDays } from '../../domain/engine/suggest';
import type { Preferences } from '../../domain/engine/types';
import type { Climate, Occasion } from '../../domain/models/tags';
import { db } from '../db';
import { requireUserId } from '../session';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

/** Clave de un ajuste propio de cada usuario (las demás, como la ubicación, son del teléfono). */
export const mine = (key: string) => `u${requireUserId()}:${key}`;

export const KEYS = {
  // Clave nueva: la anterior ('suggest.noRepeatDays') obligaba a 4 o 5 días y ya no se lee.
  noRepeatDays: 'suggest.repeatWindow',
  prefs: 'suggest.prefs',
  manualClimate: 'weather.manual',
  lastLocation: 'weather.lastLocation',
  occasion: 'today.occasion',
} as const;

/** Días sin repetir la misma combinación: 0 = sin límite (por defecto), o de 2 a 14. */
export async function getNoRepeatDays(): Promise<number> {
  return normalizeNoRepeatDays(await getSetting<number>(mine(KEYS.noRepeatDays), DEFAULT_NO_REPEAT_DAYS));
}

export const setNoRepeatDays = (days: number) => setSetting(mine(KEYS.noRepeatDays), normalizeNoRepeatDays(days));

export const getPreferences = () => getSetting<Preferences>(mine(KEYS.prefs), {});
export const setPreferences = (prefs: Preferences) => setSetting(mine(KEYS.prefs), prefs);

/** Clima elegido a mano. Vale solo para el día en que se eligió. */
export type ManualClimate = { date: string; climate: Climate };
export async function getManualClimate(today: string): Promise<Climate | null> {
  const value = await getSetting<ManualClimate | null>(mine(KEYS.manualClimate), null);
  return value && value.date === today ? value.climate : null;
}
export const setManualClimate = (today: string, climate: Climate | null) =>
  setSetting<ManualClimate | null>(mine(KEYS.manualClimate), climate ? { date: today, climate } : null);

export const getLastOccasion = () => getSetting<Occasion>(mine(KEYS.occasion), 'casual');
export const setLastOccasion = (occasion: Occasion) => setSetting(mine(KEYS.occasion), occasion);
