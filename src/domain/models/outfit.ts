import type { Occasion } from './tags';

/** Una prenda dentro del collage. x, y = centro, como fracción del lienzo (0–1). */
export type OutfitItem = {
  garmentId: number;
  x: number;
  y: number;
  /** 1 = tamaño base (40 % del ancho del lienzo) */
  scale: number;
  /** grados */
  rotation: number;
  /** orden de capa: mayor = más adelante */
  z: number;
};

export type Outfit = {
  id: number;
  userId: number;
  name: string;
  items: OutfitItem[];
  occasion?: Occasion;
  isFavorite: 0 | 1;
  source: 'MANUAL' | 'SUGGESTED';
  createdAt: number;
  updatedAt: number;
};

export type OutfitDraft = Pick<Outfit, 'name' | 'items' | 'occasion'>;

export type WearLog = {
  id: number;
  userId: number;
  /** Fecha local YYYY-MM-DD */
  date: string;
  outfitId?: number;
  garmentIds: number[];
};

export function validateOutfit(draft: OutfitDraft): string | null {
  if (draft.items.length === 0) return 'Agrega al menos una prenda al collage.';
  if (draft.name.trim().length === 0) return 'Ponle un nombre al outfit.';
  if (draft.name.trim().length > 40) return 'El nombre puede tener máximo 40 caracteres.';
  return null;
}
