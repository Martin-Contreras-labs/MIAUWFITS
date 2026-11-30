import type { Category, Climate, ColorFamily, Occasion, Pattern, Season, Style } from './tags';

export type Garment = {
  id: number;
  /** Dueña o dueño de la prenda: cada usuario tiene su propio armario */
  userId: number;
  name: string;
  category: Category;
  climates: Climate[];
  occasions: Occasion[];
  styles: Style[];
  seasons: Season[];
  /** 1 (muy casual) a 5 (muy formal) */
  formality: number;
  /** 1 (muy fresca) a 5 (muy abrigadora) */
  warmth: number;
  rainProof: boolean;
  pattern: Pattern;
  /** Hex #RRGGBB */
  primaryColor: string;
  secondaryColor: string | null;
  colorFamily: ColorFamily;
  size?: string;
  brand?: string;
  /** Pesos chilenos, entero */
  price?: number;
  /** Imagen que se muestra (recorte automático o recorte subido) */
  imageId: number;
  thumbId: number;
  originalId?: number;
  createdAt: number;
  updatedAt: number;
  archived: 0 | 1;
};

/** Datos que el formulario edita (sin ids de imagen ni fechas). */
export type GarmentDraft = Omit<Garment, 'id' | 'userId' | 'imageId' | 'thumbId' | 'originalId' | 'createdAt' | 'updatedAt' | 'archived'>;

/** Valores iniciales razonables según la categoría. */
export function emptyDraft(category: Category = 'top'): GarmentDraft {
  return {
    name: '',
    category,
    climates: [],
    occasions: [],
    styles: [],
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    formality: 2,
    warmth: category === 'outerwear' ? 4 : 2,
    rainProof: false,
    pattern: 'plain',
    primaryColor: '#CCCCCC',
    secondaryColor: null,
    colorFamily: 'neutral',
  };
}

export type DraftErrors = Partial<Record<'name' | 'climates' | 'occasions' | 'seasons' | 'price', string>>;

export function validateDraft(draft: GarmentDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.name.trim().length === 0) errors.name = 'Ponle un nombre a la prenda.';
  else if (draft.name.trim().length > 40) errors.name = 'Máximo 40 caracteres.';
  if (draft.climates.length === 0) errors.climates = 'Elige al menos un clima.';
  if (draft.occasions.length === 0) errors.occasions = 'Elige al menos una ocasión.';
  if (draft.seasons.length === 0) errors.seasons = 'Elige al menos una temporada.';
  if (draft.price !== undefined && (!Number.isInteger(draft.price) || draft.price < 0)) {
    errors.price = 'El precio debe ser un número entero.';
  }
  return errors;
}

export function normalizeDraft(draft: GarmentDraft): GarmentDraft {
  const size = draft.size?.trim();
  const brand = draft.brand?.trim();
  return {
    ...draft,
    name: draft.name.trim(),
    size: size ? size : undefined,
    brand: brand ? brand : undefined,
    formality: clamp(Math.round(draft.formality), 1, 5),
    warmth: clamp(Math.round(draft.warmth), 1, 5),
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
export function formatPrice(price: number): string {
  return clp.format(price);
}
