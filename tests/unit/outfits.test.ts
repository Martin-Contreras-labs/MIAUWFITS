import { describe, expect, it } from 'vitest';
import { MAX_SCALE, addItem, moveLayer, normalizeZ, pinch, removeItem, updateItem } from '../../src/domain/collage';
import { validateOutfit, type WearLog } from '../../src/domain/models/outfit';
import { daysBetween, localISODate, relativeDay, usageByGarment, usageLabel, usageOf } from '../../src/domain/usage';

describe('collage', () => {
  it('agrega prendas en su zona y siempre adelante', () => {
    let items = addItem([], 1, 'top');
    items = addItem(items, 2, 'bottom');
    items = addItem(items, 3, 'top');
    expect(items.map((i) => i.z)).toEqual([1, 2, 3]);
    expect(items[1].y > items[0].y).toBe(true); // el pantalón va más abajo que la polera
    expect(items[2].x !== items[0].x).toBe(true); // la segunda polera se corre para no tapar la primera
  });

  it('limita escala y normaliza el giro', () => {
    const items = updateItem(addItem([], 1, 'top'), 0, { scale: 99, rotation: 370, x: 2 });
    expect(items[0].scale).toBe(MAX_SCALE);
    expect(items[0].rotation).toBe(10);
    expect(items[0].x).toBe(1);
  });

  it('mueve capas adelante y atrás', () => {
    let items = addItem(addItem(addItem([], 1, 'top'), 2, 'bottom'), 3, 'shoes');
    items = moveLayer(items, 0, 1);
    expect(items.map((i) => i.z)).toEqual([2, 1, 3]);
    items = moveLayer(items, 2, -1);
    expect(items.map((i) => i.z)).toEqual([3, 1, 2]);
    expect(moveLayer(items, 0, 1).map((i) => i.z)).toEqual([3, 1, 2]); // ya está adelante
  });

  it('quita prendas y compacta las capas', () => {
    const items = removeItem(addItem(addItem(addItem([], 1, 'top'), 2, 'bottom'), 3, 'shoes'), 1);
    expect(items.map((i) => i.garmentId)).toEqual([1, 3]);
    expect(items.map((i) => i.z)).toEqual([1, 2]);
    expect(normalizeZ([{ ...items[0], z: 10 }, { ...items[1], z: 4 }]).map((i) => i.z)).toEqual([2, 1]);
  });

  it('calcula pellizco: doble distancia y 90° de giro', () => {
    const r = pinch({ a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }, { a: { x: 0, y: 0 }, b: { x: 0, y: 20 } });
    expect(r.scaleFactor).toBe(2);
    expect(r.rotationDelta).toBe(90);
  });

  it('valida nombre y que tenga prendas', () => {
    expect(validateOutfit({ name: 'Algo', items: [] })).toBeTruthy();
    expect(validateOutfit({ name: ' ', items: addItem([], 1, 'top') })).toBeTruthy();
    expect(validateOutfit({ name: 'Domingo', items: addItem([], 1, 'top') })).toBe(null);
  });
});

describe('uso', () => {
  const logs: WearLog[] = [
    { id: 1, userId: 2, date: '2026-11-20', outfitId: 1, garmentIds: [1, 2] },
    { id: 2, userId: 2, date: '2026-11-25', outfitId: 2, garmentIds: [1, 3] },
    { id: 3, userId: 2, date: '2026-11-25', garmentIds: [1] }, // mismo día: no cuenta doble
  ];

  it('cuenta días de uso por prenda', () => {
    const map = usageByGarment(logs);
    expect(usageOf(map, 1)).toEqual({ count: 2, lastDate: '2026-11-25', dates: ['2026-11-25', '2026-11-20'] });
    expect(usageOf(map, 2).count).toBe(1);
    expect(usageOf(map, 99).count).toBe(0);
  });

  it('arma textos de uso', () => {
    const map = usageByGarment(logs);
    expect(usageLabel(usageOf(map, 99), '2026-11-29')).toBe('Sin usar todavía');
    expect(usageLabel(usageOf(map, 2), '2026-11-29')).toBe('Usada 1 vez');
    expect(usageLabel(usageOf(map, 1), '2026-11-25')).toBe('Usada hoy · 2 veces');
    expect(relativeDay('2026-11-28', '2026-11-29')).toBe('ayer');
    expect(relativeDay('2026-11-20', '2026-11-29')).toBe('hace 9 días');
  });

  it('calcula fechas locales y diferencias', () => {
    expect(localISODate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(daysBetween('2026-02-27', '2026-03-02')).toBe(3);
  });
});
