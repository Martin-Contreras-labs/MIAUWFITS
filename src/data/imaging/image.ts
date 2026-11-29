/** Utilidades de imagen en el navegador: cargar, achicar, recortar márgenes y codificar. */

export type EncodedImage = { blob: Blob; width: number; height: number };

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

export async function loadDrawable(blob: Blob): Promise<Drawable> {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(blob);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Algunos formatos o navegadores fallan aquí: se intenta con <img>.
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw new Error('No se pudo leer la imagen. Prueba con otra foto.', { cause: error });
  }
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('El navegador no permite procesar imágenes.');
  return ctx;
}

/** Dibuja la imagen en un canvas cuyo lado mayor es como máximo `maxSide`. */
export function drawScaled(d: { source: CanvasImageSource; width: number; height: number }, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(d.width, d.height));
  const canvas = canvasOf(d.width * scale, d.height * scale);
  const ctx = context(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(d.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Recorta los márgenes transparentes y deja un pequeño borde, para que la prenda llene la tarjeta. */
export function cropToContent(canvas: HTMLCanvasElement, padding = 0.04): HTMLCanvasElement {
  const { width, height } = canvas;
  const data = context(canvas).getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas; // todo transparente: se deja igual
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * padding);
  const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad);
  const x1 = Math.min(width, maxX + 1 + pad), y1 = Math.min(height, maxY + 1 + pad);
  if (x0 === 0 && y0 === 0 && x1 === width && y1 === height) return canvas;
  const out = canvasOf(x1 - x0, y1 - y0);
  context(out).drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
  return out;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Codifica en WebP. Safari antiguo no codifica WebP desde canvas: en ese caso usa
 * PNG si hay transparencia o JPEG si no la hay.
 */
export async function encodeCanvas(canvas: HTMLCanvasElement, transparent: boolean): Promise<EncodedImage> {
  let blob = await toBlob(canvas, 'image/webp', 0.85);
  if (!blob || blob.type !== 'image/webp') {
    blob = transparent ? await toBlob(canvas, 'image/png') : await toBlob(canvas, 'image/jpeg', 0.85);
  }
  if (!blob) throw new Error('No se pudo guardar la imagen.');
  return { blob, width: canvas.width, height: canvas.height };
}

/** Píxeles RGBA de una versión pequeña (para detectar colores rápido). */
export function samplePixels(canvas: HTMLCanvasElement, size = 72): Uint8ClampedArray {
  const small = drawScaled({ source: canvas, width: canvas.width, height: canvas.height }, size);
  return context(small).getImageData(0, 0, small.width, small.height).data;
}

/** true si al menos un 5 % de la imagen es transparente (o sea, ya viene sin fondo). */
export function hasTransparency(pixels: Uint8ClampedArray): boolean {
  let transparent = 0;
  const total = pixels.length / 4;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 128) transparent++;
  return total > 0 && transparent / total >= 0.05;
}
