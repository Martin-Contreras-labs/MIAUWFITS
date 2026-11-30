import type { Climate, Occasion } from './tags';

/** Un día del plan semanal. */
export type PlanDay = {
  id: number;
  userId: number;
  /** Fecha local YYYY-MM-DD */
  date: string;
  /** Prendas planificadas; null si ese día no se pudo armar nada */
  garmentIds: number[] | null;
  occasion: Occasion;
  /** Clima elegido a mano para ese día; null = usar el pronóstico */
  climate: Climate | null;
  locked: 0 | 1;
  repeatedMain: boolean;
  reason: string | null;
  updatedAt: number;
};
