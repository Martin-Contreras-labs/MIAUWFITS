import { addItem } from '../../domain/collage';
import { applyFeedback, type Feedback } from '../../domain/engine/score';
import type { Suggestion } from '../../domain/engine/types';
import type { Garment } from '../../domain/models/garment';
import type { OutfitItem } from '../../domain/models/outfit';
import type { Category, Occasion } from '../../domain/models/tags';
import { formatISODate } from '../../domain/usage';
import { createOutfit, listOutfits } from '../../data/repositories/outfits';
import { getPreferences, setPreferences } from '../../data/repositories/settings';
import { logOutfitWorn } from '../../data/repositories/wear';

/** Orden de capas del collage: el abrigo atrás, los accesorios adelante. */
const LAYER_ORDER: Category[] = ['outerwear', 'top', 'onepiece', 'bottom', 'shoes', 'accessory'];

export function collageItems(garments: Garment[]): OutfitItem[] {
  const sorted = [...garments].sort((a, b) => LAYER_ORDER.indexOf(a.category) - LAYER_ORDER.indexOf(b.category));
  return sorted.reduce<OutfitItem[]>((items, g) => addItem(items, g.id, g.category), []);
}

export function suggestionName(date: string): string {
  return `Sugerencia ${formatISODate(date)}`.replace(/\./g, '');
}

const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Reutiliza un outfit guardado con exactamente las mismas prendas; si no hay, crea uno sugerido. */
export async function outfitFor(s: Suggestion, occasion: Occasion, date: string): Promise<number> {
  const ids = s.garments.map((g) => g.id);
  const existing = (await listOutfits()).find((o) => sameSet(o.items.map((i) => i.garmentId), ids));
  if (existing) return existing.id;
  return createOutfit({ name: suggestionName(date), items: collageItems(s.garments), occasion }, 'SUGGESTED');
}

export async function giveFeedback(s: Suggestion, kind: Feedback): Promise<void> {
  await setPreferences(applyFeedback(await getPreferences(), s.garments, kind));
}

/** "Lo usé hoy" desde una sugerencia. */
export async function wearSuggestion(s: Suggestion, occasion: Occasion, date: string): Promise<number> {
  const id = await outfitFor(s, occasion, date);
  await logOutfitWorn(id, s.garments.map((g) => g.id), date);
  await giveFeedback(s, 'wear');
  return id;
}

/** "Guardar": queda en Outfits y suma como "Me gusta". */
export async function saveSuggestion(s: Suggestion, occasion: Occasion, date: string): Promise<number> {
  const id = await outfitFor(s, occasion, date);
  await giveFeedback(s, 'like');
  return id;
}
