import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

/**
 * Ejecuta una consulta a la base y vuelve a ejecutarla sola cada vez que cambian los datos que lee.
 * Devuelve `undefined` mientras carga.
 */
export function useLiveQuery<T>(query: () => Promise<T>, deps: ReadonlyArray<unknown>): T | undefined {
  const [state, setState] = useState<{ value: T } | undefined>(undefined);

  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: (value) => setState({ value }),
      error: (error) => console.error('[MIAUWFITS] consulta fallida', error),
    });
    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state?.value;
}
