import type { SuggestContext } from '../../domain/engine/types';
import type { Garment } from '../../domain/models/garment';
import type { PlanDay } from '../../domain/models/plan';
import type { Climate, Occasion } from '../../domain/models/tags';
import { addDays } from '../../domain/usage';
import { climateOfDay, seasonOf, type WeatherDay } from '../../domain/weather';

export type ClimateSource = 'forecast' | 'manual' | 'fallback';

export type WeekDay = {
  date: string;
  ctx: SuggestContext;
  forecast: WeatherDay | null;
  climateSource: ClimateSource;
  row: PlanDay | undefined;
};

export type DayOverride = { occasion?: Occasion; climate?: Climate | null };

export const weekDates = (today: string) => Array.from({ length: 7 }, (_, i) => addDays(today, i));

/**
 * Contexto de cada día: clima elegido a mano para ese día, si no el pronóstico,
 * y si no hay pronóstico (sin internet) el clima elegido hoy o Templado.
 */
export function buildWeek(
  today: string,
  forecast: WeatherDay[],
  rows: PlanDay[],
  defaults: { occasion: Occasion; fallbackClimate: Climate },
  overrides: Record<string, DayOverride> = {},
): WeekDay[] {
  return weekDates(today).map((date) => {
    const row = rows.find((r) => r.date === date);
    const f = forecast.find((d) => d.date === date) ?? null;
    const o = overrides[date] ?? {};
    const manual = o.climate !== undefined ? o.climate : (row?.climate ?? null);
    const climate: Climate = manual ?? (f ? climateOfDay(f) : defaults.fallbackClimate);
    const climateSource: ClimateSource = manual ? 'manual' : f ? 'forecast' : 'fallback';
    return {
      date,
      forecast: f,
      climateSource,
      row,
      ctx: {
        date,
        climate,
        // La lluvia solo se conoce con pronóstico; con clima manual no se exige.
        rainProb: !manual && f ? f.rainProb : 0,
        occasion: o.occasion ?? row?.occasion ?? defaults.occasion,
        season: seasonOf(date),
      },
    };
  });
}

/** El día tiene prendas y todas siguen en el armario (no archivadas). */
export function hasValidOutfit(row: PlanDay | undefined, garments: Garment[]): boolean {
  if (!row?.garmentIds || row.garmentIds.length === 0) return false;
  return row.garmentIds.every((id) => garments.some((g) => g.id === id && g.archived === 0));
}

/** Prendas del día sin datos rotos (las prendas borradas o archivadas cuentan como faltantes). */
export function brokenRefs(row: PlanDay | undefined, garments: Garment[]): boolean {
  return Boolean(row?.garmentIds && !hasValidOutfit(row, garments));
}
