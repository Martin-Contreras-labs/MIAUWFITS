import { useMemo } from 'react';
import type { Garment } from '../../domain/models/garment';
import { listGarments } from '../../data/repositories/garments';
import { useLiveQuery } from '../../data/useLiveQuery';
import type { GarmentLookup } from './CollageCanvas';

/** Todas las prendas (incluidas las archivadas, que pueden seguir en outfits antiguos). */
export function useGarments(): { garments: Garment[] | undefined; lookup: GarmentLookup } {
  const garments = useLiveQuery(listGarments, []);
  const lookup = useMemo<GarmentLookup>(
    () => new Map((garments ?? []).map((g) => [g.id, { name: g.name, imageId: g.imageId }])),
    [garments],
  );
  return { garments, lookup };
}
