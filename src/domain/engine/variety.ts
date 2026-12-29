import type { Garment } from '../models/garment';
import type { Category } from '../models/tags';
import { daysBetween } from '../usage';
import type { HistoryEntry } from './types';

/** Lo que cuesta usar una prenda que no calza exacto con el filtro: menos que repetir la de ayer. */
export const BORROW_PENALTY = 0.1;

/** Costo de repetir una prenda según a cuántos días está el otro uso (1 = ayer o mañana). */
const GAP_PENALTY = [0.14, 0.14, 0.07, 0.045, 0.03, 0.02, 0.01];

/** Cuánto se nota repetir cada tipo de prenda. */
const CATEGORY_WEIGHT: Record<Category, number> = {
  top: 1.5,
  onepiece: 1.5,
  bottom: 1,
  shoes: 0.9,
  outerwear: 0.5,
  accessory: 0.5,
};

/** Suma por cada uso cercano, antes o después: repetir tres veces pesa más que repetir dos. */
export function repeatPenalty(garment: Garment, date: string, history: HistoryEntry[]): number {
  let sum = 0;
  for (const h of history) {
    if (h.garmentIds.includes(garment.id)) sum += GAP_PENALTY[Math.abs(daysBetween(h.date, date))] ?? 0;
  }
  return sum * CATEGORY_WEIGHT[garment.category];
}

/** Costo de repetir una pieza entre las sugerencias de una misma lista. */
export function listPenalty(pieces: Garment[], shown: ReadonlyMap<number, number>): number {
  return pieces.reduce((acc, p) => acc + 0.05 * CATEGORY_WEIGHT[p.category] * (shown.get(p.id) ?? 0), 0);
}
