import { hexToRgb, rgbToHsl, type HSL } from '../colors';

/** Un color se considera neutro (negro, blanco, gris, beige) si casi no tiene saturación o es muy claro u oscuro. */
export function isNeutralColor(hsl: HSL): boolean {
  return hsl.s < 0.18 || hsl.l < 0.14 || hsl.l > 0.93;
}

/** Color intenso: saturado y ni muy claro (pastel) ni muy oscuro. */
export function isSaturatedColor(hsl: HSL): boolean {
  return !isNeutralColor(hsl) && hsl.s >= 0.45 && hsl.l >= 0.22 && hsl.l <= 0.72;
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Puntaje 0–1 de dos colores no neutros. */
export function pairHarmony(a: HSL, b: HSL): number {
  const dh = hueDistance(a.h, b.h);
  const bothIntense = isSaturatedColor(a) && isSaturatedColor(b);
  if (dh <= 12) return Math.abs(a.l - b.l) >= 0.12 ? 1 : 0.85; // tono sobre tono
  if (dh <= 30) return 0.85; // análogos
  if (dh >= 160) return 0.8; // complementarios (180° ± 20°)
  if (bothIntense) return 0.15; // dos intensos que chocan
  return 0.5;
}

/**
 * Armonía de una lista de colores (hex). 1 = combina muy bien, 0 = choca.
 * - Todo neutro: 0,85 (seguro pero plano).
 * - Neutros + un acento: 1.
 * - Varios colores: promedio de pares no neutros.
 */
export function colorHarmony(hexes: string[]): number {
  const colors = hexes.map((h) => rgbToHsl(hexToRgb(h)));
  const accents = colors.filter((c) => !isNeutralColor(c));
  if (accents.length === 0) return 0.85;
  if (accents.length === 1) return 1;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < accents.length; i++) {
    for (let j = i + 1; j < accents.length; j++) {
      sum += pairHarmony(accents[i], accents[j]);
      n++;
    }
  }
  return sum / n;
}

/**
 * Cuántos colores intensos DISTINTOS hay. Tonos a menos de 15° se cuentan como el mismo color,
 * así un look rojo de pies a cabeza (tono sobre tono) es un solo color.
 */
export function countSaturated(hexes: string[]): number {
  const hues: number[] = [];
  for (const hsl of hexes.map((h) => rgbToHsl(hexToRgb(h)))) {
    if (isSaturatedColor(hsl) && !hues.some((h) => hueDistance(h, hsl.h) <= 15)) hues.push(hsl.h);
  }
  return hues.length;
}
