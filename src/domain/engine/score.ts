import { daysBetween } from '../usage';
import type { Garment } from '../models/garment';
import type { Climate, Occasion, Style } from '../models/tags';
import { STYLES } from '../models/tags';
import { colorHarmony } from './colorHarmony';
import { isWildcard } from './rules';
import type { Preferences, Suggestion, SuggestContext } from './types';

export const WEIGHTS = { climate: 0.3, occasion: 0.25, color: 0.2, rotation: 0.15, style: 0.1 } as const;

/** Abrigo ideal (1–5) de cada pieza según el clima. */
const TARGET_WARMTH: Record<Climate, number> = { hot: 1.5, mild: 2.75, cold: 4.25 };
/** Formalidad ideal (1–5) según la ocasión. */
const TARGET_FORMALITY: Record<Occasion, number> = { casual: 2, work: 3, formal: 4.5, sport: 1, night: 3.5, home: 1 };

const fit = (value: number, target: number) => Math.max(0, 1 - Math.abs(value - target) / 4);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Días sin usar → 0–1. Nunca usada = 1; 14 días o más = 1. */
export function rotationOf(lastUsed: string | null | undefined, today: string): number {
  if (!lastUsed) return 1;
  return Math.min(1, Math.max(0, daysBetween(lastUsed, today)) / 14);
}

export type LastUsed = Map<number, string | null>;

export function climateScore(pieces: Garment[], climate: Climate): number {
  return avg(pieces.filter((p) => p.category !== 'accessory').map((p) => fit(p.warmth, TARGET_WARMTH[climate])));
}

export function occasionScore(pieces: Garment[], occasion: Occasion): number {
  const main = pieces.filter((p) => p.category !== 'accessory');
  return fit(avg(main.map((p) => p.formality)), TARGET_FORMALITY[occasion]);
}

export function rotationScore(pieces: Garment[], lastUsed: LastUsed, today: string): number {
  return avg(pieces.map((p) => rotationOf(lastUsed.get(p.id), today)));
}

/** Qué tan unido es el estilo: el estilo más compartido, contando comodines a medias. */
export function styleScore(pieces: Garment[]): number {
  let best = 0;
  for (const { id } of STYLES) {
    const s = avg(pieces.map((p) => (p.styles.includes(id as Style) ? 1 : isWildcard(p) ? 0.7 : 0)));
    best = Math.max(best, s);
  }
  return best;
}

/** Estilo predominante, para el aprendizaje. */
export function dominantStyle(pieces: Garment[]): Style | null {
  let best: Style | null = null;
  let bestCount = 0;
  for (const { id } of STYLES) {
    const count = pieces.filter((p) => p.styles.includes(id as Style)).length;
    if (count > bestCount) {
      best = id as Style;
      bestCount = count;
    }
  }
  return best;
}

/** Claves de preferencia de un outfit: su combinación de familias de color y su estilo. */
export function preferenceKeys(pieces: Garment[]): string[] {
  const families = [...new Set(pieces.filter((p) => p.category !== 'accessory').map((p) => p.colorFamily))].sort();
  const keys = [`color:${families.join('+')}`];
  const style = dominantStyle(pieces);
  if (style) keys.push(`style:${style}`);
  return keys;
}

export type Feedback = 'like' | 'wear' | 'dismiss';
const FEEDBACK_DELTA: Record<Feedback, number> = { like: 1, wear: 0.5, dismiss: -1 };

/** Ajusta los pesos aprendidos. Cada clave queda entre −3 y 3. */
export function applyFeedback(prefs: Preferences, pieces: Garment[], kind: Feedback): Preferences {
  const next = { ...prefs };
  for (const key of preferenceKeys(pieces)) {
    next[key] = Math.max(-3, Math.min(3, (next[key] ?? 0) + FEEDBACK_DELTA[kind]));
  }
  return next;
}

/** Factor entre 0,85 y 1,15 según lo aprendido. */
export function preferenceFactor(pieces: Garment[], prefs: Preferences): number {
  const sum = preferenceKeys(pieces).reduce((acc, k) => acc + (prefs[k] ?? 0), 0);
  return 1 + 0.15 * Math.tanh(sum / 2);
}

export function scoreOutfit(
  pieces: Garment[],
  ctx: SuggestContext,
  lastUsed: LastUsed,
  prefs: Preferences,
): Pick<Suggestion, 'score' | 'parts'> {
  const parts = {
    climate: climateScore(pieces, ctx.climate),
    occasion: occasionScore(pieces, ctx.occasion),
    color: colorHarmony(pieces.map((p) => p.primaryColor)),
    rotation: rotationScore(pieces, lastUsed, ctx.date),
    style: styleScore(pieces),
  };
  const base =
    WEIGHTS.climate * parts.climate +
    WEIGHTS.occasion * parts.occasion +
    WEIGHTS.color * parts.color +
    WEIGHTS.rotation * parts.rotation +
    WEIGHTS.style * parts.style;
  return { score: base * preferenceFactor(pieces, prefs), parts };
}

/** Puntaje de una prenda sola, para quedarse con las mejores de cada categoría antes de combinar. */
export function pieceScore(g: Garment, ctx: SuggestContext, lastUsed: LastUsed): number {
  const warmth = g.category === 'accessory' ? 1 : fit(g.warmth, TARGET_WARMTH[ctx.climate]);
  return 0.5 * warmth + 0.3 * fit(g.formality, TARGET_FORMALITY[ctx.occasion]) + 0.2 * rotationOf(lastUsed.get(g.id), ctx.date);
}
