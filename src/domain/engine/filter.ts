import type { Garment } from '../models/garment';
import type { Category } from '../models/tags';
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

export type Pools = Record<Category, Garment[]>;

export function poolsFor(garments: Garment[], ctx: SuggestContext): Pools {
  const pools: Pools = { top: [], bottom: [], onepiece: [], outerwear: [], shoes: [], accessory: [] };
  for (const g of garments) if (eligible(g, ctx)) pools[g.category].push(g);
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
