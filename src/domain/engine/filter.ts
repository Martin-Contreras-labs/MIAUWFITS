import type { Garment } from '../models/garment';
import type { Category, Climate, Occasion } from '../models/tags';
import type { SuggestContext } from './types';

/** Filtro duro: quita archivadas y lo que no sirve para la ocasión, el clima o la temporada. */
export function eligible(garment: Garment, ctx: SuggestContext): boolean {
  return (
    garment.archived === 0 &&
    garment.occasions.includes(ctx.occasion) &&
    garment.climates.includes(ctx.climate) &&
    garment.seasons.includes(ctx.season)
  );
}

/** Climas y ocasiones vecinas: de ahí se pide prestado cuando el filtro deja muy poca ropa. */
const NEAR_CLIMATES: Record<Climate, Climate[]> = { hot: ['mild'], mild: ['hot', 'cold'], cold: ['mild'] };
const NEAR_OCCASIONS: Record<Occasion, Occasion[]> = {
  casual: ['work', 'sport', 'night', 'home'],
  work: ['casual', 'formal'],
  formal: ['work', 'night'],
  sport: ['casual', 'home'],
  night: ['formal', 'casual'],
  home: ['casual', 'sport'],
};

/**
 * No calza exacto con el filtro, pero casi: falla solo el clima o solo la ocasión, y por un paso.
 * La temporada y el archivado nunca se relajan.
 */
export function nearMatch(garment: Garment, ctx: SuggestContext): boolean {
  if (garment.archived !== 0 || !garment.seasons.includes(ctx.season)) return false;
  const climateOk = garment.climates.includes(ctx.climate);
  const occasionOk = garment.occasions.includes(ctx.occasion);
  if (climateOk === occasionOk) return false; // calza del todo, o falla en ambas
  return climateOk
    ? garment.occasions.some((o) => NEAR_OCCASIONS[ctx.occasion].includes(o))
    : garment.climates.some((c) => NEAR_CLIMATES[ctx.climate].includes(c));
}

export type Pools = Record<Category, Garment[]>;

export function poolsFor(garments: Garment[], ctx: SuggestContext, matches = eligible): Pools {
  const pools: Pools = { top: [], bottom: [], onepiece: [], outerwear: [], shoes: [], accessory: [] };
  for (const g of garments) if (matches(g, ctx)) pools[g.category].push(g);
  return pools;
}

const CATEGORY_NAMES: Record<Category, string> = {
  top: 'parte superior',
  bottom: 'parte inferior',
  onepiece: 'enterizo',
  outerwear: 'abrigo',
  shoes: 'calzado',
  accessory: 'accesorio',
};

/** Explica en español qué falta para poder armar un outfit (null si hay piezas suficientes). */
export function missingPieces(pools: Pools, needsCoat: boolean, rainy: boolean): string | null {
  const missing: string[] = [];
  const hasBase = pools.onepiece.length > 0 || (pools.top.length > 0 && pools.bottom.length > 0);
  if (!hasBase) {
    if (pools.top.length === 0) missing.push(CATEGORY_NAMES.top);
    if (pools.bottom.length === 0) missing.push(CATEGORY_NAMES.bottom);
  }
  if (pools.shoes.length === 0) missing.push(CATEGORY_NAMES.shoes);
  if (needsCoat && pools.outerwear.length === 0) missing.push(CATEGORY_NAMES.outerwear);
  if (missing.length > 0) return `Te falta ${joinEs(missing)} para este clima y ocasión.`;
  if (rainy && ![...pools.shoes, ...pools.outerwear].some((g) => g.rainProof)) {
    return 'Hay lluvia: necesitas calzado o abrigo marcado como "apto para lluvia".';
  }
  return null;
}

function joinEs(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}
