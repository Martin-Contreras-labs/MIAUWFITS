import { forecastUrl, parseForecast, roundCoord, type Forecast } from '../domain/weather';
import { db, type WeatherCacheRow } from './db';
import { getSetting, KEYS, setSetting } from './repositories/settings';

/** El pronóstico guardado se considera fresco por 3 horas. */
const FRESH_MS = 3 * 60 * 60 * 1000;

type Coords = { lat: number; lon: number };

export type WeatherFailure = 'denied' | 'offline' | 'error';
export type WeatherLoad =
  | { ok: true; forecast: Forecast; stale: boolean }
  | { ok: false; failure: WeatherFailure };

/** Ubicación del GPS. Rechaza con 'denied' si Gaby no dio permiso. */
export function currentPosition(timeoutMs = 8_000): Promise<Coords> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('error'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? 'denied' : 'error')),
      // maximumAge: una ubicación de la última media hora sirve y ahorra batería.
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 30 * 60 * 1000 },
    );
  });
}

async function cachedForecast(today: string): Promise<Forecast | null> {
  const rows = (await db.weatherCache.where('date').aboveOrEqual(today).toArray()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (rows.length === 0 || rows[0].date !== today) return null;
  return {
    lat: rows[0].lat,
    lon: rows[0].lon,
    currentC: rows[0].currentC ?? null,
    fetchedAt: rows[0].fetchedAt,
    days: rows.map(({ date, tempMinC, tempMaxC, rainProb, code }) => ({ date, tempMinC, tempMaxC, rainProb, code })),
  };
}

async function saveForecast(f: Forecast): Promise<void> {
  const rows: WeatherCacheRow[] = f.days.map((d, i) => ({
    ...d,
    lat: f.lat,
    lon: f.lon,
    fetchedAt: f.fetchedAt,
    currentC: i === 0 ? f.currentC : null,
  }));
  await db.transaction('rw', db.weatherCache, async () => {
    await db.weatherCache.clear();
    await db.weatherCache.bulkPut(rows);
  });
}

/**
 * Pronóstico de 7 días: usa la caché si es de las últimas 3 horas; si no, GPS + Open-Meteo.
 * Si falla internet o el GPS, devuelve la caché aunque sea antigua (stale) o el motivo del fallo.
 */
export async function loadForecast(today: string, { force = false } = {}): Promise<WeatherLoad> {
  const cached = await cachedForecast(today);
  if (cached && !force && Date.now() - cached.fetchedAt < FRESH_MS) return { ok: true, forecast: cached, stale: false };

  let coords: Coords | null = null;
  let failure: WeatherFailure = 'error';
  try {
    coords = await currentPosition();
    await setSetting(KEYS.lastLocation, { lat: roundCoord(coords.lat), lon: roundCoord(coords.lon) });
  } catch (e) {
    failure = (e as Error).message === 'denied' ? 'denied' : 'error';
    coords = await getSetting<Coords | null>(KEYS.lastLocation, null);
  }

  if (coords) {
    if (!navigator.onLine) {
      failure = 'offline';
    } else {
      try {
        const res = await fetch(forecastUrl(coords.lat, coords.lon));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const forecast = parseForecast(await res.json(), coords.lat, coords.lon);
        await saveForecast(forecast);
        return { ok: true, forecast, stale: false };
      } catch {
        failure = navigator.onLine ? 'error' : 'offline';
      }
    }
  }

  if (cached) return { ok: true, forecast: cached, stale: true };
  return { ok: false, failure };
}
