import type { Garment } from '../models/garment';
import type { Style } from '../models/tags';
import { countSaturated } from './colorHarmony';

/** Estilos que combinan con todo. */
export const WILDCARD_STYLES: ReadonlyArray<Style> = ['minimal', 'classic'];

export const isWildcard = (g: Garment) => g.styles.length === 0 || g.styles.some((s) => WILDCARD_STYLES.includes(s));

/** Diferencia máxima de 1 punto de formalidad entre piezas. */
export function formalityOk(pieces: Garment[]): boolean {
  const values = pieces.map((p) => p.formality);
  return Math.max(...values) - Math.min(...values) <= 1;
}

/** Máximo una pieza estampada. */
export function patternOk(pieces: Garment[]): boolean {
  return pieces.filter((p) => p.pattern === 'patterned').length <= 1;
}

/** Máximo dos colores intensos (no neutros) distintos. */
export function saturationOk(pieces: Garment[]): boolean {
  return countSaturated(pieces.map((p) => p.primaryColor)) <= 2;
}

/**
 * Las piezas que no son comodín (minimal, clásico o sin estilo) comparten al menos un estilo.
 * Así un outfit streetwear + minimal pasa, pero boho + sport no.
 */
export function styleOk(pieces: Garment[]): boolean {
  const strict = pieces.filter((p) => !isWildcard(p));
  if (strict.length <= 1) return true;
  return strict[0].styles.some((s) => strict.every((p) => p.styles.includes(s)));
}

export function passesRules(pieces: Garment[]): boolean {
  return formalityOk(pieces) && patternOk(pieces) && saturationOk(pieces) && styleOk(pieces);
}
