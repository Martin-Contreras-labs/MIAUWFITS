import { DEFAULT_NO_REPEAT_DAYS } from '../../domain/engine/suggest';
import type { Preferences } from '../../domain/engine/types';
import type { Climate, Occasion } from '../../domain/models/tags';
import { db } from '../db';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

export const KEYS = {
  noRepeatDays: 'suggest.noRepeatDays',
  prefs: 'suggest.prefs',
  manualClimate: 'weather.manual',
  lastLocation: 'weather.lastLocation',
  occasion: 'today.occasion',
} as const;

/** 4 o 5 días sin repetir (5 por defecto). */
export async function getNoRepeatDays(): Promise<4 | 5> {
  const value = await getSetting<number>(KEYS.noRepeatDays, DEFAULT_NO_REPEAT_DAYS);
  return value === 4 ? 4 : 5;
}

export const setNoRepeatDays = (days: 4 | 5) => setSetting(KEYS.noRepeatDays, days);

export const getPreferences = () => getSetting<Preferences>(KEYS.prefs, {});
export const setPreferences = (prefs: Preferences) => setSetting(KEYS.prefs, prefs);

/** Clima elegido a mano. Vale solo para el día en que se eligió. */
export type ManualClimate = { date: string; climate: Climate };
export async function getManualClimate(today: string): Promise<Climate | null> {
  const value = await getSetting<ManualClimate | null>(KEYS.manualClimate, null);
  return value && value.date === today ? value.climate : null;
}
export const setManualClimate = (today: string, climate: Climate | null) =>
  setSetting<ManualClimate | null>(KEYS.manualClimate, climate ? { date: today, climate } : null);

export const getLastOccasion = () => getSetting<Occasion>(KEYS.occasion, 'casual');
export const setLastOccasion = (occasion: Occasion) => setSetting(KEYS.occasion, occasion);
