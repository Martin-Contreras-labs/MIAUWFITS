import type { Garment } from '../models/garment';
import type { Climate, Occasion, Season } from '../models/tags';

export type SuggestContext = {
  /** Fecha local YYYY-MM-DD del día a vestir */
  date: string;
  climate: Climate;
  /** 0–100; sin internet, 0 */
  rainProb: number;
  occasion: Occasion;
  season: Season;
};

/** Combinación ya vestida o planificada, para no repetir. */
export type HistoryEntry = { date: string; garmentIds: number[] };

/** Pesos aprendidos de "Me gusta", "Lo usé" y "Descartar". Clave → valor (−3 a 3). */
export type Preferences = Record<string, number>;

export type Suggestion = {
  /** Clave estable: ids ordenados de las piezas base (sin accesorios). Sirve para descartar. */
  key: string;
  garments: Garment[];
  score: number;
  parts: { climate: number; occasion: number; color: number; rotation: number; style: number };
};

export type SuggestResult =
  | { ok: true; suggestions: Suggestion[] }
  | { ok: false; reason: string };
