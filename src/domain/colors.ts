import type { ColorFamily } from './models/tags';

export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 204, g: 204, b: 204 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** h en grados 0–360, s y l entre 0 y 1. */
export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

function distance(a: RGB, b: RGB): number {
  // Distancia "redmean": barata y más cercana a la percepción que la euclidiana simple.
  const rm = (a.r + b.r) / 2;
  const dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** Clasifica un color en una familia fija: neutro, cálido, frío, pastel o tierra. */
export function classifyColorFamily(hex: string): ColorFamily {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  if (s < 0.15 || l < 0.12 || l > 0.94) return 'neutral';
  // Beige, crema y arena: claros, poco saturados y amarillentos. Se tratan como neutros.
  if (h >= 20 && h <= 60 && s < 0.55 && l >= 0.6) return 'neutral';
  if (l >= 0.68) return 'pastel';
  const brownish = h >= 15 && h <= 60 && l < 0.6 && s < 0.65;
  const olive = h > 60 && h <= 100 && l < 0.45 && s < 0.5;
  if (brownish || olive) return 'earth';
  if (h < 70 || h >= 330) return 'warm';
  return 'cool';
}

const NAMED: ReadonlyArray<[string, RGB]> = [
  ['Blanco', { r: 250, g: 250, b: 250 }],
  ['Crema', { r: 243, g: 234, b: 214 }],
  ['Gris claro', { r: 200, g: 200, b: 200 }],
  ['Gris', { r: 128, g: 128, b: 128 }],
  ['Gris oscuro', { r: 64, g: 64, b: 68 }],
  ['Negro', { r: 20, g: 20, b: 22 }],
  ['Beige', { r: 216, g: 195, b: 165 }],
  ['Camel', { r: 180, g: 138, b: 106 }],
  ['Café', { r: 110, g: 72, b: 46 }],
  ['Rojo', { r: 200, g: 30, b: 40 }],
  ['Burdeo', { r: 110, g: 20, b: 40 }],
  ['Rosado', { r: 240, g: 150, b: 180 }],
  ['Rosado pálido', { r: 250, g: 218, b: 221 }],
  ['Fucsia', { r: 220, g: 40, b: 140 }],
  ['Naranjo', { r: 240, g: 130, b: 40 }],
  ['Mostaza', { r: 205, g: 165, b: 40 }],
  ['Amarillo', { r: 245, g: 220, b: 60 }],
  ['Verde oliva', { r: 110, g: 115, b: 60 }],
  ['Verde', { r: 50, g: 140, b: 70 }],
  ['Verde salvia', { r: 169, g: 196, b: 160 }],
  ['Verde menta', { r: 170, g: 230, b: 200 }],
  ['Turquesa', { r: 40, g: 180, b: 180 }],
  ['Celeste', { r: 150, g: 200, b: 235 }],
  ['Azul', { r: 40, g: 80, b: 180 }],
  ['Azul mezclilla', { r: 122, g: 147, b: 184 }],
  ['Azul marino', { r: 25, g: 35, b: 80 }],
  ['Morado', { r: 110, g: 50, b: 150 }],
  ['Lila', { r: 200, g: 162, b: 200 }],
];

/** Nombre aproximado en español, para mostrar y para buscar ("lila", "negro"…). */
export function colorName(hex: string): string {
  const rgb = hexToRgb(hex);
  let best = NAMED[0];
  let bestD = Infinity;
  for (const entry of NAMED) {
    const d = distance(rgb, entry[1]);
    if (d < bestD) {
      bestD = d;
      best = entry;
    }
  }
  return best[0];
}

/**
 * Encuentra el color principal y el secundario de una prenda ya recortada.
 * `pixels` es RGBA (como ImageData.data). Ignora los píxeles transparentes del fondo.
 */
export function extractDominantColors(pixels: Uint8ClampedArray | Uint8Array): {
  primary: string;
  secondary: string | null;
} {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  let counted = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key);
    if (bin) {
      bin.n++;
      bin.r += r;
      bin.g += g;
      bin.b += b;
    } else {
      bins.set(key, { n: 1, r, g, b });
    }
    counted++;
  }
  if (counted === 0) return { primary: '#CCCCCC', secondary: null };

  // Agrupa bins parecidos (sombras y brillos del mismo color) en grupos.
  const sorted = [...bins.values()].sort((a, b) => b.n - a.n);
  const groups: Array<{ n: number; rgb: RGB; sum: RGB }> = [];
  for (const bin of sorted) {
    const rgb = { r: bin.r / bin.n, g: bin.g / bin.n, b: bin.b / bin.n };
    const group = groups.find((g) => distance(g.rgb, rgb) < 90);
    if (group) {
      group.n += bin.n;
      group.sum.r += bin.r;
      group.sum.g += bin.g;
      group.sum.b += bin.b;
      group.rgb = { r: group.sum.r / group.n, g: group.sum.g / group.n, b: group.sum.b / group.n };
    } else {
      groups.push({ n: bin.n, rgb, sum: { r: bin.r, g: bin.g, b: bin.b } });
    }
  }
  groups.sort((a, b) => b.n - a.n);
  const primary = rgbToHex(groups[0].rgb);
  const second = groups[1];
  // El secundario cuenta si cubre al menos el 12 % de la prenda.
  const secondary = second && second.n / counted >= 0.12 ? rgbToHex(second.rgb) : null;
  return { primary, secondary };
}
