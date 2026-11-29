import { colorName } from './colors';
import type { Garment } from './models/garment';
import { labelOf, CATEGORIES, type Category, type Climate, type ColorFamily, type Occasion, type Season, type Style } from './models/tags';

export type ClosetFilters = {
  category: Category | 'all';
  climates: Climate[];
  occasions: Occasion[];
  styles: Style[];
  seasons: Season[];
  colorFamilies: ColorFamily[];
};

export const NO_FILTERS: ClosetFilters = {
  category: 'all',
  climates: [],
  occasions: [],
  styles: [],
  seasons: [],
  colorFamilies: [],
};

/** Cuántos filtros del panel "Filtros" están activos (la categoría se cuenta aparte). */
export function countActiveFilters(f: ClosetFilters): number {
  return f.climates.length + f.occasions.length + f.styles.length + f.seasons.length + f.colorFamilies.length;
}

/** Minúsculas y sin tildes, para buscar "frio" y encontrar "Frío". */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Dentro de cada grupo basta con que coincida uno (O); entre grupos deben cumplirse todos (Y). */
function matchesAny<T>(selected: T[], values: T[]): boolean {
  return selected.length === 0 || selected.some((s) => values.includes(s));
}

export function filterGarments(garments: Garment[], filters: ClosetFilters, query = ''): Garment[] {
  const q = normalizeText(query);
  return garments.filter((g) => {
    if (g.archived) return false;
    if (filters.category !== 'all' && g.category !== filters.category) return false;
    if (!matchesAny(filters.climates, g.climates)) return false;
    if (!matchesAny(filters.occasions, g.occasions)) return false;
    if (!matchesAny(filters.styles, g.styles)) return false;
    if (!matchesAny(filters.seasons, g.seasons)) return false;
    if (!matchesAny(filters.colorFamilies, [g.colorFamily])) return false;
    if (q) {
      const haystack = normalizeText(
        [
          g.name,
          g.brand ?? '',
          labelOf(CATEGORIES, g.category),
          colorName(g.primaryColor),
          g.secondaryColor ? colorName(g.secondaryColor) : '',
        ].join(' '),
      );
      if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}
