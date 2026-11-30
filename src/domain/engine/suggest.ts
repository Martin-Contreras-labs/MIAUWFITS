import type { Garment } from '../models/garment';
import { RAIN_THRESHOLD } from '../weather';
import { daysBetween } from '../usage';
import { colorHarmony } from './colorHarmony';
import { missingPieces, poolsFor } from './filter';
import { passesRules } from './rules';
import { pieceScore, scoreOutfit, type LastUsed } from './score';
import type { HistoryEntry, Preferences, Suggestion, SuggestContext, SuggestResult } from './types';

export const DEFAULT_NO_REPEAT_DAYS = 5;
export const MAX_SUGGESTIONS = 5;
/** Cuántas prendas por categoría entran a combinarse (las mejores). Evita millones de combinaciones. */
const POOL_LIMIT = { top: 14, bottom: 12, onepiece: 8, outerwear: 6, shoes: 8, accessory: 6 } as const;

export type SuggestOptions = {
  history?: HistoryEntry[];
  /** 4 o 5 */
  noRepeatDays?: number;
  prefs?: Preferences;
  /** Claves descartadas en esta sesión */
  exclude?: ReadonlySet<string>;
  /** Prendas principales (superior o enterizo) que no deben usarse: el plan semanal no las repite. */
  avoidMainIds?: ReadonlySet<number>;
  limit?: number;
};

export const outfitKey = (garments: Garment[]) =>
  garments
    .map((g) => g.id)
    .sort((a, b) => a - b)
    .join('-');

/** Última fecha de uso por prenda. */
export function lastUsedMap(history: HistoryEntry[], today: string): LastUsed {
  const map: LastUsed = new Map();
  for (const h of history) {
    if (h.date > today) continue; // lo planificado a futuro no cuenta como usado
    for (const id of h.garmentIds) {
      const prev = map.get(id);
      if (!prev || h.date > prev) map.set(id, h.date);
    }
  }
  return map;
}

/**
 * ¿La base (superior + inferior, o el enterizo) ya se usó o se planificó dentro de la ventana?
 * Ventana: menos de `days` días antes o después del día a vestir.
 */
export function isRecentRepeat(baseIds: number[], date: string, history: HistoryEntry[], days: number): boolean {
  return history.some(
    (h) => Math.abs(daysBetween(h.date, date)) < days && baseIds.every((id) => h.garmentIds.includes(id)),
  );
}

export const mainPiece = (pieces: Garment[]) => pieces.find((p) => p.category === 'top' || p.category === 'onepiece')!;

/**
 * Motor de sugerencias: filtro duro → armado → reglas de sentido → puntaje → sin repetir.
 * Devuelve hasta 5 outfits, cada uno con una prenda principal distinta.
 */
export function suggestOutfits(garments: Garment[], ctx: SuggestContext, options: SuggestOptions = {}): SuggestResult {
  const history = options.history ?? [];
  const noRepeatDays = options.noRepeatDays ?? DEFAULT_NO_REPEAT_DAYS;
  const prefs = options.prefs ?? {};
  const limit = options.limit ?? MAX_SUGGESTIONS;
  const rainy = ctx.rainProb >= RAIN_THRESHOLD;
  // Con frío el abrigo es obligatorio; con lluvia es opcional (basta calzado o abrigo apto para lluvia).
  const needsCoat = ctx.climate === 'cold';
  const lastUsed = lastUsedMap(history, ctx.date);

  const pools = poolsFor(garments, ctx);
  const missing = missingPieces(pools, needsCoat, rainy);
  if (missing) return { ok: false, reason: missing };

  const best = (list: Garment[], n: number) =>
    [...list].sort((a, b) => pieceScore(b, ctx, lastUsed) - pieceScore(a, ctx, lastUsed) || a.id - b.id).slice(0, n);
  const tops = best(pools.top, POOL_LIMIT.top);
  const bottoms = best(pools.bottom, POOL_LIMIT.bottom);
  const onepieces = best(pools.onepiece, POOL_LIMIT.onepiece);
  // Con lluvia, el calzado apto entra siempre a la lista aunque no esté entre los mejores.
  const shoes = best(pools.shoes, POOL_LIMIT.shoes);
  const coatList = best(pools.outerwear, POOL_LIMIT.outerwear);
  const coats: Array<Garment | null> = needsCoat ? coatList : rainy ? [null, ...coatList] : [null];
  const accessories = best(pools.accessory, POOL_LIMIT.accessory);
  if (rainy) {
    for (const g of [...pools.shoes, ...pools.outerwear]) {
      if (!g.rainProof) continue;
      const list = g.category === 'shoes' ? shoes : coats;
      if (!list.includes(g)) list.push(g);
    }
  }

  const bases: Garment[][] = [...tops.flatMap((t) => bottoms.map((b) => [t, b])), ...onepieces.map((o) => [o])];

  let rejectedByRepeat = 0;
  const candidates: Suggestion[] = [];
  for (const base of bases) {
    if (isRecentRepeat(base.map((g) => g.id), ctx.date, history, noRepeatDays)) {
      rejectedByRepeat++;
      continue;
    }
    for (const shoe of shoes) {
      for (const coat of coats) {
        if (rainy && !shoe.rainProof && !coat?.rainProof) continue;
        const pieces = coat ? [...base, shoe, coat] : [...base, shoe];
        if (!passesRules(pieces)) continue;
        const key = outfitKey(pieces);
        if (options.exclude?.has(key)) continue;
        candidates.push({ key, garments: pieces, ...scoreOutfit(pieces, ctx, lastUsed, prefs) });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const chosen: Suggestion[] = [];
  const usedMain = new Set<number>();
  for (const c of candidates) {
    const main = mainPiece(c.garments).id;
    if (usedMain.has(main) || options.avoidMainIds?.has(main)) continue;
    usedMain.add(main);
    chosen.push(withAccessories(c, accessories, ctx, lastUsed, prefs));
    if (chosen.length >= limit) break;
  }

  if (chosen.length === 0) {
    return {
      ok: false,
      reason:
        rejectedByRepeat > 0 && rejectedByRepeat === bases.length
          ? `Ya usaste todas tus combinaciones posibles en los últimos ${noRepeatDays} días. Agrega prendas o cambia la ocasión.`
          : 'Tus prendas no combinan entre sí para esta ocasión (formalidad, estampados o estilos). Prueba otra ocasión o agrega prendas.',
    };
  }
  return { ok: true, suggestions: chosen };
}

/** Suma hasta 2 accesorios si respetan las reglas y no empeoran la armonía de color. */
function withAccessories(
  s: Suggestion,
  accessories: Garment[],
  ctx: SuggestContext,
  lastUsed: LastUsed,
  prefs: Preferences,
): Suggestion {
  let pieces = s.garments;
  for (const acc of accessories) {
    if (pieces.length - s.garments.length >= 2) break;
    const next = [...pieces, acc];
    if (!passesRules(next)) continue;
    const before = colorHarmony(pieces.map((p) => p.primaryColor));
    const after = colorHarmony(next.map((p) => p.primaryColor));
    if (after + 0.001 < before) continue;
    pieces = next;
  }
  if (pieces === s.garments) return s;
  return { key: s.key, garments: pieces, ...scoreOutfit(pieces, ctx, lastUsed, prefs) };
}
