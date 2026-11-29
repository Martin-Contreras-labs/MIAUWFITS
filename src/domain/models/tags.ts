/**
 * Listas FIJAS de etiquetas. Solo se amplían aquí, en el código (decisión 10 de docs/ARCHITECTURE.md).
 * Los ids van en inglés y se guardan en la base; las etiquetas en español se muestran en la app.
 */

export type Option<T extends string> = { readonly id: T; readonly label: string };

export const CATEGORIES = [
  { id: 'top', label: 'Parte superior' },
  { id: 'bottom', label: 'Parte inferior' },
  { id: 'onepiece', label: 'Enterizo' },
  { id: 'outerwear', label: 'Abrigo' },
  { id: 'shoes', label: 'Calzado' },
  { id: 'accessory', label: 'Accesorio' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Category = (typeof CATEGORIES)[number]['id'];

/** Calor > 24 °C · Templado 15–24 °C · Frío < 15 °C */
export const CLIMATES = [
  { id: 'hot', label: 'Calor' },
  { id: 'mild', label: 'Templado' },
  { id: 'cold', label: 'Frío' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Climate = (typeof CLIMATES)[number]['id'];

export const OCCASIONS = [
  { id: 'casual', label: 'Casual' },
  { id: 'work', label: 'Trabajo/estudio' },
  { id: 'formal', label: 'Formal' },
  { id: 'sport', label: 'Deporte' },
  { id: 'night', label: 'Salida nocturna' },
  { id: 'home', label: 'Casa' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Occasion = (typeof OCCASIONS)[number]['id'];

export const STYLES = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'classic', label: 'Clásico' },
  { id: 'sporty', label: 'Sport' },
  { id: 'boho', label: 'Boho' },
  { id: 'oversize', label: 'Oversize' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Style = (typeof STYLES)[number]['id'];

/** Hemisferio sur. */
export const SEASONS = [
  { id: 'spring', label: 'Primavera' },
  { id: 'summer', label: 'Verano' },
  { id: 'autumn', label: 'Otoño' },
  { id: 'winter', label: 'Invierno' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Season = (typeof SEASONS)[number]['id'];

export const PATTERNS = [
  { id: 'plain', label: 'Liso' },
  { id: 'patterned', label: 'Estampado' },
] as const satisfies ReadonlyArray<Option<string>>;
export type Pattern = (typeof PATTERNS)[number]['id'];

export const COLOR_FAMILIES = [
  { id: 'neutral', label: 'Neutro' },
  { id: 'warm', label: 'Tonos cálidos' },
  { id: 'cool', label: 'Tonos fríos' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'earth', label: 'Tierra' },
] as const satisfies ReadonlyArray<Option<string>>;
export type ColorFamily = (typeof COLOR_FAMILIES)[number]['id'];

export const FORMALITY_LABELS = ['Muy casual', 'Casual', 'Intermedio', 'Arreglado', 'Muy formal'] as const;
export const WARMTH_LABELS = ['Muy fresca', 'Fresca', 'Media', 'Abrigadora', 'Muy abrigadora'] as const;

export function labelOf<T extends string>(options: ReadonlyArray<Option<T>>, id: T): string {
  return options.find((o) => o.id === id)?.label ?? id;
}
