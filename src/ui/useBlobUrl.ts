import { useEffect, useState } from 'react';
import { getImage } from '../data/repositories/garments';

/** URL temporal para mostrar un Blob en un <img>; se libera sola al desmontar. */
export function useBlobUrl(blob: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

/** Carga una imagen guardada en la base y devuelve su URL temporal. */
export function useStoredImageUrl(imageId: number | undefined): string | undefined {
  const [blob, setBlob] = useState<Blob | null>(null);
  useEffect(() => {
    let alive = true;
    if (imageId === undefined) {
      setBlob(null);
      return;
    }
    getImage(imageId).then((img) => {
      if (alive) setBlob(img?.blob ?? null);
    });
    return () => {
      alive = false;
    };
  }, [imageId]);
  return useBlobUrl(blob);
}
