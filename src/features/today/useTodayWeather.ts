import { useCallback, useEffect, useState } from 'react';
import { loadForecast, type WeatherLoad } from '../../data/weather';

export type WeatherState = { status: 'loading' } | ({ status: 'done' } & WeatherLoad);

/** Carga el pronóstico al abrir y cuando vuelve internet. `refresh` fuerza una consulta nueva. */
export function useTodayWeather(today: string): { state: WeatherState; refresh: () => void } {
  const [state, setState] = useState<WeatherState>({ status: 'loading' });

  const run = useCallback(
    (force: boolean) => {
      let cancelled = false;
      if (force) setState({ status: 'loading' });
      loadForecast(today, { force })
        .then((result) => !cancelled && setState({ status: 'done', ...result }))
        .catch(() => !cancelled && setState({ status: 'done', ok: false, failure: 'error' }));
      return () => {
        cancelled = true;
      };
    },
    [today],
  );

  useEffect(() => {
    const cancel = run(false);
    const onOnline = () => run(false);
    window.addEventListener('online', onOnline);
    return () => {
      cancel();
      window.removeEventListener('online', onOnline);
    };
  }, [run]);

  return { state, refresh: () => void run(true) };
}
