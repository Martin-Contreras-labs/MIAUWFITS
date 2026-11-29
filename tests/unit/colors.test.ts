import { describe, expect, it } from 'vitest';
import { classifyColorFamily, colorName, extractDominantColors, hexToRgb, rgbToHex } from '../../src/domain/colors';

function pixels(...runs: Array<[number, [number, number, number, number]]>): Uint8ClampedArray {
  const total = runs.reduce((n, [count]) => n + count, 0);
  const data = new Uint8ClampedArray(total * 4);
  let i = 0;
  for (const [count, rgba] of runs) {
    for (let k = 0; k < count; k++) {
      data.set(rgba, i);
      i += 4;
    }
  }
  return data;
}

describe('colores', () => {
  it('convierte hex y rgb ida y vuelta', () => {
    expect(rgbToHex(hexToRgb('#c8a2c8'))).toBe('#C8A2C8');
  });

  it('clasifica familias de color', () => {
    expect(classifyColorFamily('#FFFFFF')).toBe('neutral');
    expect(classifyColorFamily('#141416')).toBe('neutral');
    expect(classifyColorFamily('#808080')).toBe('neutral');
    expect(classifyColorFamily('#FADADD')).toBe('pastel');
    expect(classifyColorFamily('#C8A2C8')).toBe('pastel'); // lila
    expect(classifyColorFamily('#D8C3A5')).toBe('neutral'); // beige
    expect(classifyColorFamily('#A9C4A0')).toBe('pastel'); // verde salvia
    expect(classifyColorFamily('#6E482E')).toBe('earth');
    expect(classifyColorFamily('#C81E28')).toBe('warm');
    expect(classifyColorFamily('#2850B4')).toBe('cool');
  });

  it('nombra colores en español', () => {
    expect(colorName('#C8A2C8')).toBe('Lila');
    expect(colorName('#111111')).toBe('Negro');
    expect(colorName('#7A93B8')).toBe('Azul mezclilla');
  });

  it('ignora el fondo transparente y encuentra principal y secundario', () => {
    const data = pixels(
      [500, [0, 255, 0, 0]], // fondo transparente verde: no debe contar
      [300, [200, 162, 200, 255]], // lila
      [100, [250, 250, 250, 255]], // blanco
    );
    const { primary, secondary } = extractDominantColors(data);
    expect(colorName(primary)).toBe('Lila');
    expect(secondary && colorName(secondary)).toBe('Blanco');
  });

  it('no inventa un secundario cuando casi no hay', () => {
    const data = pixels([950, [20, 20, 22, 255]], [50, [240, 130, 40, 255]]);
    const { primary, secondary } = extractDominantColors(data);
    expect(colorName(primary)).toBe('Negro');
    expect(secondary).toBe(null);
  });

  it('devuelve gris si la imagen está vacía', () => {
    expect(extractDominantColors(new Uint8ClampedArray(16)).primary).toBe('#CCCCCC');
  });
});
