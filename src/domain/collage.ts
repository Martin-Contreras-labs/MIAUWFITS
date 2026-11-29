import type { OutfitItem } from './models/outfit';
import type { Category } from './models/tags';

export const MIN_SCALE = 0.35;
export const MAX_SCALE = 2.5;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Posición inicial sugerida según el tipo de prenda, para que el collage nazca ordenado. */
const SLOT: Record<Category, { x: number; y: number; scale: number }> = {
  outerwear: { x: 0.3, y: 0.3, scale: 1.15 },
  top: { x: 0.62, y: 0.27, scale: 1 },
  onepiece: { x: 0.5, y: 0.42, scale: 1.3 },
  bottom: { x: 0.45, y: 0.66, scale: 1.05 },
  shoes: { x: 0.75, y: 0.86, scale: 0.65 },
  accessory: { x: 0.18, y: 0.78, scale: 0.55 },
};

export function topZ(items: OutfitItem[]): number {
  return items.reduce((max, i) => Math.max(max, i.z), 0);
}

/** Agrega una prenda en su lugar típico; si ya hay algo ahí, la corre un poco. */
export function addItem(items: OutfitItem[], garmentId: number, category: Category): OutfitItem[] {
  const slot = SLOT[category];
  const crowd = items.filter((i) => Math.abs(i.x - slot.x) < 0.08 && Math.abs(i.y - slot.y) < 0.08).length;
  const item: OutfitItem = {
    garmentId,
    x: clamp(slot.x + crowd * 0.06, 0.05, 0.95),
    y: clamp(slot.y + crowd * 0.06, 0.05, 0.95),
    scale: slot.scale,
    rotation: 0,
    z: topZ(items) + 1,
  };
  return [...items, item];
}

export function updateItem(items: OutfitItem[], index: number, change: Partial<OutfitItem>): OutfitItem[] {
  return items.map((item, i) => {
    if (i !== index) return item;
    const next = { ...item, ...change };
    return {
      ...next,
      x: clamp(next.x, 0, 1),
      y: clamp(next.y, 0, 1),
      scale: clamp(next.scale, MIN_SCALE, MAX_SCALE),
      rotation: ((next.rotation % 360) + 540) % 360 - 180,
    };
  });
}

export function removeItem(items: OutfitItem[], index: number): OutfitItem[] {
  return normalizeZ(items.filter((_, i) => i !== index));
}

/** Deja las capas como 1, 2, 3… manteniendo el orden. */
export function normalizeZ(items: OutfitItem[]): OutfitItem[] {
  const order = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.z - b.item.z);
  const z = new Map(order.map((o, rank) => [o.index, rank + 1]));
  return items.map((item, index) => ({ ...item, z: z.get(index) ?? item.z }));
}

/** Intercambia la capa con la prenda que está justo delante (dir = 1) o detrás (dir = -1). */
export function moveLayer(items: OutfitItem[], index: number, dir: 1 | -1): OutfitItem[] {
  const normalized = normalizeZ(items);
  const current = normalized[index];
  if (!current) return items;
  const target = current.z + dir;
  const other = normalized.findIndex((i) => i.z === target);
  if (other < 0) return normalized;
  return normalized.map((item, i) => (i === index ? { ...item, z: target } : i === other ? { ...item, z: current.z } : item));
}

/** Escala y giro a partir de dos dedos: distancia y ángulo antes/después. */
export function pinch(
  before: { a: { x: number; y: number }; b: { x: number; y: number } },
  after: { a: { x: number; y: number }; b: { x: number; y: number } },
): { scaleFactor: number; rotationDelta: number } {
  const dist = (p: typeof before) => Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
  const angle = (p: typeof before) => (Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x) * 180) / Math.PI;
  const d0 = dist(before);
  return {
    scaleFactor: d0 > 0 ? dist(after) / d0 : 1,
    rotationDelta: angle(after) - angle(before),
  };
}
