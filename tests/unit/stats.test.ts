import { describe, expect, it } from 'vitest';
import type { Garment } from '../../src/domain/models/garment';
import type { WearLog } from '../../src/domain/models/outfit';
import { getStats } from '../../src/domain/stats';

let nextId = 1;
function g(partial: Partial<Garment> = {}): Garment {
  const id = nextId++;
  return {
    id,
    userId: 2,
    name: `Prenda ${id}`,
    category: 'top',
    climates: ['mild'],
    occasions: ['casual'],
    styles: [],
    seasons: ['spring'],
    formality: 2,
    warmth: 2,
    rainProof: false,
    pattern: 'plain',
    primaryColor: '#FFFFFF',
    secondaryColor: null,
    colorFamily: 'neutral',
    imageId: 1,
    thumbId: 1,
    createdAt: id,
    updatedAt: id,
    archived: 0,
    ...partial,
  };
}

const log = (date: string, ...garmentIds: number[]): WearLog => ({ id: 0, userId: 2, date, garmentIds });

describe('estadísticas', () => {
  const polera = g({ name: 'Polera', price: 10_000 });
  const jeans = g({ name: 'Jeans', category: 'bottom', primaryColor: '#3B4E7A', colorFamily: 'cool', price: 30_000 });
  const vestido = g({ name: 'Vestido', category: 'onepiece', primaryColor: '#FADADD', colorFamily: 'pastel', price: 50_000 });
  const vieja = g({ name: 'Archivada', archived: 1, price: 99_000 });
  const logs = [log('2026-11-20', polera.id, jeans.id), log('2026-11-25', polera.id), log('2026-11-28', polera.id, jeans.id)];
  const s = getStats([polera, jeans, vestido, vieja], logs, '2026-11-30');

  it('cuenta solo prendas activas', () => {
    expect(s.activeCount).toBe(3);
    expect(s.usedAtLeastOnce).toBe(2);
    expect(s.neverUsed).toBe(1);
    expect(s.daysLogged).toBe(3);
  });

  it('más y menos usadas', () => {
    expect(s.mostUsed.map((u) => [u.garment.name, u.count])).toEqual([
      ['Polera', 3],
      ['Jeans', 2],
    ]);
    expect(s.leastUsed[0]).toMatchObject({ count: 0, daysSince: null });
    expect(s.leastUsed[0].garment.name).toBe('Vestido');
    expect(s.mostUsed[0].daysSince).toBe(2);
    expect(s.leastUsed.map((u) => u.garment.name)).toEqual(['Vestido']); // no repite las más usadas
  });

  it('colores y categorías del armario', () => {
    expect(s.families.map((f) => [f.id, f.pct])).toEqual([
      ['neutral', 33],
      ['cool', 33],
      ['pastel', 33],
    ]);
    expect(s.colors.map((c) => c.name)).toContain('Blanco');
    expect(s.categories.map((c) => c.id)).toEqual(['top', 'bottom', 'onepiece']);
  });

  it('gasto y costo por uso (sin contar archivadas)', () => {
    expect(s.spend.total).toBe(90_000);
    expect(s.spend.pricedCount).toBe(3);
    expect(s.spend.avgPerUse).toBe(18_000); // 90.000 / 5 usos
    expect(s.spend.best[0]).toMatchObject({ perUse: 3333, uses: 3 });
    expect(s.spend.worst[0].garment.name).toBe('Vestido'); // nunca usado: cuesta el precio completo
  });

  it('armario vacío', () => {
    const empty = getStats([], [], '2026-11-30');
    expect(empty.activeCount).toBe(0);
    expect(empty.spend.avgPerUse).toBeNull();
    expect(empty.families).toEqual([]);
  });
});
