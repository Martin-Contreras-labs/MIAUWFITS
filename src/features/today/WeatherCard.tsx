import { CLIMATES, labelOf, type Climate } from '../../domain/models/tags';
import { RAIN_THRESHOLD, weatherText, type WeatherDay } from '../../domain/weather';
import { CloudIcon, RainIcon, SnowflakeIcon, SunIcon } from '../../ui/icons';
import type { WeatherState } from './useTodayWeather';

type Props = {
  state: WeatherState;
  day: WeatherDay | null;
  currentC: number | null;
  manual: Climate | null;
  climate: Climate | null;
  onOpen: () => void;
};

const FAILURE_TEXT = {
  denied: 'Sin permiso de ubicación.',
  offline: 'Sin internet.',
  error: 'No pudimos cargar el clima.',
} as const;

function ClimateIcon({ climate, rainy }: { climate: Climate | null; rainy: boolean }) {
  if (rainy) return <RainIcon size={34} />;
  if (climate === 'hot') return <SunIcon size={34} />;
  if (climate === 'cold') return <SnowflakeIcon size={34} />;
  return <CloudIcon size={34} />;
}

const deg = (n: number) => `${Math.round(n)}°`;

/** Tarjeta del clima de hoy. Tocarla abre la elección manual. */
export function WeatherCard({ state, day, currentC, manual, climate, onOpen }: Props) {
  const rainy = !manual && (day?.rainProb ?? 0) >= RAIN_THRESHOLD;

  let title: string;
  let detail: string;
  if (manual) {
    title = `Elegiste ${labelOf(CLIMATES, manual).toLowerCase()}`;
    detail = 'Toca para cambiarlo o volver al pronóstico.';
  } else if (day) {
    title = `${deg(currentC ?? day.tempMaxC)} · ${weatherText(day.code)}`;
    detail = `Máx ${deg(day.tempMaxC)} · Mín ${deg(day.tempMinC)} · Lluvia ${Math.round(day.rainProb)} %`;
    if (state.status !== 'loading' && state.ok && state.stale) detail += ' · sin actualizar';
  } else if (state.status === 'loading') {
    title = 'Buscando el clima…';
    detail = 'Usamos tu ubicación para el pronóstico.';
  } else {
    title = state.ok ? 'Clima no disponible' : FAILURE_TEXT[state.failure];
    detail = 'Toca para elegir Calor, Templado o Frío.';
  }

  return (
    <button type="button" className="weather-card" onClick={onOpen} aria-label={`Clima: ${title}. ${detail}`}>
      <span className="weather-card__icon">
        <ClimateIcon climate={climate} rainy={rainy} />
      </span>
      <span className="weather-card__text">
        <strong>{title}</strong>
        <span>{detail}</span>
      </span>
      {climate && <span className="chip weather-card__chip">{labelOf(CLIMATES, climate)}</span>}
    </button>
  );
}
