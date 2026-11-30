import type { WearLog } from './models/outfit';

export type Usage = { count: number; lastDate: string | null; dates: string[] };

const EMPTY: Usage = { count: 0, lastDate: null, dates: [] };

/** Fecha local de hoy como YYYY-MM-DD (no UTC: en Chile de noche UTC ya es "mañana"). */
export function localISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** Suma (o resta) días a una fecha YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Uso por prenda a partir del registro. Una prenda cuenta una vez por día aunque se registre dos veces. */
export function usageByGarment(logs: WearLog[]): Map<number, Usage> {
  const days = new Map<number, Set<string>>();
  for (const log of logs) {
    for (const id of log.garmentIds) {
      if (!days.has(id)) days.set(id, new Set());
      days.get(id)!.add(log.date);
    }
  }
  const result = new Map<number, Usage>();
  for (const [id, set] of days) {
    const dates = [...set].sort().reverse();
    result.set(id, { count: dates.length, lastDate: dates[0] ?? null, dates });
  }
  return result;
}

export function usageOf(map: Map<number, Usage>, garmentId: number): Usage {
  return map.get(garmentId) ?? EMPTY;
}

/** Texto corto para tarjetas: "Sin usar todavía", "Usada hoy", "Usada 3 veces". */
export function usageLabel(usage: Usage, today: string = localISODate()): string {
  if (usage.count === 0) return 'Sin usar todavía';
  if (usage.lastDate === today) return usage.count === 1 ? 'Usada hoy' : `Usada hoy · ${usage.count} veces`;
  return usage.count === 1 ? 'Usada 1 vez' : `Usada ${usage.count} veces`;
}

/** "hoy", "ayer", "hace 5 días". */
export function relativeDay(iso: string, today: string = localISODate()): string {
  const d = daysBetween(iso, today);
  if (d <= 0) return 'hoy';
  if (d === 1) return 'ayer';
  return `hace ${d} días`;
}

const longDate = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function formatISODate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return longDate.format(new Date(Date.UTC(y, m - 1, d)));
}
