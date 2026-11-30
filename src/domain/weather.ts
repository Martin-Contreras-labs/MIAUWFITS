import type { Climate, Season } from './models/tags';

/** Pronóstico de un día (fecha local YYYY-MM-DD). */
export type WeatherDay = {
  date: string;
  tempMinC: number;
  tempMaxC: number;
  /** 0–100 */
  rainProb: number;
  /** Código WMO de Open-Meteo */
  code: number;
};

export type Forecast = {
  lat: number;
  lon: number;
  /** Temperatura actual, si la API la entrega */
  currentC: number | null;
  days: WeatherDay[];
  fetchedAt: number;
};

/** Lluvia ≥ 50 % obliga a llevar calzado o abrigo apto para lluvia. */
export const RAIN_THRESHOLD = 50;

/**
 * Temperatura "de uso" del día: pesa más la máxima porque es cuando Gaby está fuera.
 * Calor > 24 °C · Templado 15–24 °C · Frío < 15 °C.
 */
export function feltTemp(day: Pick<WeatherDay, 'tempMinC' | 'tempMaxC'>): number {
  return day.tempMinC * 0.35 + day.tempMaxC * 0.65;
}

export function climateFromTemp(tempC: number): Climate {
  if (tempC > 24) return 'hot';
  if (tempC < 15) return 'cold';
  return 'mild';
}

export function climateOfDay(day: WeatherDay): Climate {
  return climateFromTemp(feltTemp(day));
}

/** Temporada del hemisferio sur según el mes. */
export function seasonOf(isoDate: string): Season {
  const month = Number(isoDate.slice(5, 7));
  if (month === 12 || month <= 2) return 'summer';
  if (month <= 5) return 'autumn';
  if (month <= 8) return 'winter';
  return 'spring';
}

/** Descripción corta en español del código WMO. */
export function weatherText(code: number): string {
  if (code === 0) return 'Despejado';
  if (code <= 2) return 'Parcial nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Neblina';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Lluvia';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Nieve';
  if (code >= 95) return 'Tormenta';
  return 'Variable';
}

/** Redondea coordenadas a ~1 km: suficiente para el clima y no guarda la ubicación exacta. */
export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

export function forecastUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: String(roundCoord(lat)),
    longitude: String(roundCoord(lon)),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
    current: 'temperature_2m,weather_code',
    timezone: 'auto',
    forecast_days: '7',
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

type OpenMeteoResponse = {
  current?: { temperature_2m?: number };
  daily?: {
    time?: string[];
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    weather_code?: Array<number | null>;
  };
};

/** Convierte la respuesta de Open-Meteo. Lanza error si no trae días válidos. */
export function parseForecast(json: unknown, lat: number, lon: number, now = Date.now()): Forecast {
  const data = (json ?? {}) as OpenMeteoResponse;
  const d = data.daily;
  const days: WeatherDay[] = [];
  for (let i = 0; i < (d?.time?.length ?? 0); i++) {
    const max = d?.temperature_2m_max?.[i];
    const min = d?.temperature_2m_min?.[i];
    if (typeof max !== 'number' || typeof min !== 'number') continue;
    days.push({
      date: d!.time![i],
      tempMaxC: max,
      tempMinC: min,
      rainProb: d?.precipitation_probability_max?.[i] ?? 0,
      code: d?.weather_code?.[i] ?? -1,
    });
  }
  if (days.length === 0) throw new Error('Pronóstico vacío');
  const current = data.current?.temperature_2m;
  return {
    lat: roundCoord(lat),
    lon: roundCoord(lon),
    currentC: typeof current === 'number' ? current : null,
    days,
    fetchedAt: now,
  };
}
