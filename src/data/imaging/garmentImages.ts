import { classifyColorFamily, extractDominantColors } from '../../domain/colors';
import type { ColorFamily } from '../../domain/models/tags';
import { cropToContent, drawScaled, encodeCanvas, hasTransparency, loadDrawable, samplePixels, type EncodedImage } from './image';
import { removeBackgroundOnDevice } from './removeBackground';

/** Lado mayor de la imagen guardada y de la miniatura (docs/ARCHITECTURE.md § Modelo de datos). */
export const DISPLAY_SIZE = 1024;
export const THUMB_SIZE = 256;

export type DetectedColors = { primary: string; secondary: string | null; family: ColorFamily };

export type PreparedImages = {
  kind: 'CUTOUT' | 'USER_CUTOUT' | 'ORIGINAL';
  display: EncodedImage;
  thumb: EncodedImage;
  original?: EncodedImage;
  colors: DetectedColors;
  /** Para avisar si un "recorte propio" en realidad trae fondo. */
  transparent: boolean;
};

/** Achica la foto de la cámara a 1024 px (menos memoria para el recorte y menos espacio guardado). */
export async function prepareOriginal(file: Blob): Promise<EncodedImage> {
  const drawable = await loadDrawable(file);
  try {
    return await encodeCanvas(drawScaled(drawable, DISPLAY_SIZE), false);
  } finally {
    drawable.release();
  }
}

async function finish(source: Blob, kind: PreparedImages['kind'], original?: EncodedImage): Promise<PreparedImages> {
  const drawable = await loadDrawable(source);
  try {
    const scaled = drawScaled(drawable, DISPLAY_SIZE);
    const transparent = kind !== 'ORIGINAL' && hasTransparency(samplePixels(scaled, 48));
    const content = transparent ? cropToContent(scaled) : scaled;
    const display = await encodeCanvas(content, transparent);
    const thumb = await encodeCanvas(drawScaled({ source: content, width: content.width, height: content.height }, THUMB_SIZE), transparent);
    const { primary, secondary } = extractDominantColors(samplePixels(content));
    return {
      kind,
      display,
      thumb,
      original,
      transparent,
      colors: { primary, secondary, family: classifyColorFamily(primary) },
    };
  } finally {
    drawable.release();
  }
}

/** Recorte automático del fondo + miniatura + colores. */
export async function prepareAutoCutout(original: EncodedImage, onProgress?: (fraction: number) => void): Promise<PreparedImages> {
  const cutout = await removeBackgroundOnDevice(original.blob, onProgress);
  return finish(cutout, 'CUTOUT', original);
}

/** La usuaria sube su propia imagen ya recortada (PNG/WebP con transparencia). */
export function prepareUserCutout(file: Blob, original?: EncodedImage): Promise<PreparedImages> {
  return finish(file, 'USER_CUTOUT', original);
}

/** Último recurso: guardar la foto tal cual, con fondo. */
export function prepareWithoutCutout(original: EncodedImage): Promise<PreparedImages> {
  return finish(original.blob, 'ORIGINAL', original);
}
