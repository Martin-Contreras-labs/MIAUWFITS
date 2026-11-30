import { colorName } from './colors';
import type { Garment } from './models/garment';
import type { WearLog } from './models/outfit';
import { CATEGORIES, COLOR_FAMILIES, type Category, type ColorFamily } from './models/tags';
import { daysBetween, usageByGarment, usageOf } from './usage';

export type GarmentUse = { garment: Garment; count: number; lastDate: string | null; daysSince: number | null };
export type Share<T> = { id: T; label: string; count: number; pct: number };
export type ColorCount = { name: string; hex: string; count: number };

export type Stats = {
  activeCount: number;
  /** Días distintos con algo registrado como usado */
  daysLogged: number;
  usedAtLeastOnce: number;
  neverUsed: number;
  mostUsed: GarmentUse[];
  leastUsed: GarmentUse[];
  families: Share<ColorFamily>[];
  colors: ColorCount[];
  categories: Share<Category>[];
};

const pct = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

/** Estadísticas del armario (sin precios: se quitaron de la app) a partir de las prendas y el registro de uso. Solo cuenta prendas no archivadas. */
export function getStats(garments: Garment[], logs: WearLog[], today: string, top = 5): Stats {
  const active = garments.filter((g) => g.archived === 0);
  const usage = usageByGarment(logs);
  const uses: GarmentUse[] = active.map((garment) => {
    const u = usageOf(usage, garment.id);
    return {
      garment,
      count: u.count,
      lastDate: u.lastDate,
      daysSince: u.lastDate ? daysBetween(u.lastDate, today) : null,
    };
  });

  const mostUsed = uses
    .filter((u) => u.count > 0)
    .sort((a, b) => b.count - a.count || (b.lastDate ?? '').localeCompare(a.lastDate ?? '') || a.garment.id - b.garment.id)
    .slice(0, top);

  // Menos usadas: primero las nunca usadas (las más antiguas en el armario), luego las de uso más lejano.
  // No repite las que ya salen en "más usadas" (pasa con armarios chicos).
  const inMost = new Set(mostUsed.map((u) => u.garment.id));
  const leastUsed = uses
    .filter((u) => !inMost.has(u.garment.id))
    .sort(
      (a, b) =>
        a.count - b.count ||
        (a.lastDate ?? '').localeCompare(b.lastDate ?? '') ||
        a.garment.createdAt - b.garment.createdAt,
    )
    .slice(0, top);

  const families = COLOR_FAMILIES.map(({ id, label }) => {
    const count = active.filter((g) => g.colorFamily === id).length;
    return { id, label, count, pct: pct(count, active.length) };
  })
    .filter((f) => f.count > 0)
    .sort((a, b) => b.count - a.count);

  const colorMap = new Map<string, ColorCount>();
  for (const g of active) {
    const name = colorName(g.primaryColor);
    const entry = colorMap.get(name) ?? { name, hex: g.primaryColor, count: 0 };
    entry.count++;
    colorMap.set(name, entry);
  }
  const colors = [...colorMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 8);

  const categories = CATEGORIES.map(({ id, label }) => {
    const count = active.filter((g) => g.category === id).length;
    return { id, label, count, pct: pct(count, active.length) };
  }).filter((c) => c.count > 0);


  return {
    activeCount: active.length,
    daysLogged: new Set(logs.map((l) => l.date)).size,
    usedAtLeastOnce: uses.filter((u) => u.count > 0).length,
    neverUsed: uses.filter((u) => u.count === 0).length,
    mostUsed,
    leastUsed,
    families,
    colors,
    categories,
  };
}
