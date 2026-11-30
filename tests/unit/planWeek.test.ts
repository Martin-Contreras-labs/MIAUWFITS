import { describe, expect, it } from 'vitest';
import type { Garment } from '../../src/domain/models/garment';
import { planWeek, type PlanDayInput } from '../../src/domain/engine/planWeek';
import type { SuggestContext } from '../../src/domain/engine/types';
import { addDays } from '../../src/domain/usage';

let nextId = 1;
function g(partial: Partial<Garment> & Pick<Garment, 'category'>): Garment {
  const id = nextId++;
  return {
    id,
    userId: 2,
    name: `${partial.category}-${id}`,
    climates: ['mild', 'cold'],
    occasions: ['casual'],
    styles: ['minimal'],
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    formality: 2,
    warmth: 3,
    rainProof: false,
    pattern: 'plain',
    primaryColor: '#FFFFFF',
    secondaryColor: null,
    colorFamily: 'neutral',
    imageId: 1,
    thumbId: 1,
    createdAt: 0,
    updatedAt: 0,
    archived: 0,
    ...partial,
  };
}

const base: SuggestContext = { date: '2026-11-30', climate: 'mild', rainProb: 0, occasion: 'casual', season: 'spring' };
const week = (over: (i: number) => Partial<SuggestContext> = () => ({})): PlanDayInput[] =>
  Array.from({ length: 7 }, (_, i) => ({ ctx: { ...base, date: addDays(base.date, i), ...over(i) } }));

function closet(tops: number) {
  return [
    ...Array.from({ length: tops }, () => g({ category: 'top' })),
    g({ category: 'bottom' }),
    g({ category: 'bottom', primaryColor: '#1A1A1A' }),
    g({ category: 'bottom', primaryColor: '#3B4E7A', colorFamily: 'cool' }),
    g({ category: 'shoes' }),
    g({ category: 'shoes', rainProof: true, primaryColor: '#111111' }),
    g({ category: 'outerwear', warmth: 4, rainProof: true, primaryColor: '#B48A6A', colorFamily: 'earth' }),
  ];
}

const mainOf = (items: Garment[], ids: number[] | null) =>
  ids?.map((id) => items.find((x) => x.id === id)!).find((x) => x.category === 'top')?.id;

describe('plan semanal', () => {
  it('7 días con outfit y sin prenda principal repetida', () => {
    const items = closet(8);
    const plan = planWeek(items, week());
    expect(plan.every((d) => d.garmentIds !== null)).toBe(true);
    const mains = plan.map((d) => mainOf(items, d.garmentIds));
    expect(new Set(mains).size).toBe(7);
    expect(plan.some((d) => d.repeatedMain)).toBe(false);
  });

  it('usa el clima de cada día: con frío agrega abrigo, con lluvia exige algo apto', () => {
    const items = closet(8);
    const plan = planWeek(items, week((i) => (i === 2 ? { climate: 'cold' } : i === 4 ? { rainProb: 80 } : {})));
    const cats = (i: number) => plan[i].garmentIds!.map((id) => items.find((x) => x.id === id)!);
    expect(cats(2).some((p) => p.category === 'outerwear')).toBe(true);
    expect(cats(4).some((p) => p.rainProof)).toBe(true);
  });

  it('respeta los días fijados y no repite su prenda principal en otro día', () => {
    const items = closet(8);
    const fixed = [items[0].id, items[8].id, items[11].id];
    const days = week();
    days[3] = { ...days[3], locked: fixed };
    const plan = planWeek(items, days);
    expect(plan[3]).toMatchObject({ locked: true, garmentIds: fixed });
    const others = plan.filter((_, i) => i !== 3).map((d) => mainOf(items, d.garmentIds));
    expect(others).not.toContain(items[0].id);
  });

  it('con pocas prendas repite la principal y lo avisa en vez de dejar días vacíos', () => {
    const items = closet(2);
    const plan = planWeek(items, week(), { noRepeatDays: 4 });
    expect(plan.filter((d) => d.garmentIds).length).toBeGreaterThan(2);
    expect(plan.some((d) => d.repeatedMain)).toBe(true);
  });

  it('"Otra idea": evita la combinación actual de ese día', () => {
    const items = closet(8);
    const first = planWeek(items, week());
    const days = week();
    days[0] = { ...days[0], avoidKeys: new Set([first[0].key!]) };
    const second = planWeek(items, days);
    expect(second[0].key).not.toBe(first[0].key);
  });

  it('explica por qué un día queda vacío', () => {
    const items = closet(8).map((x) => ({ ...x, occasions: ['casual' as const] }));
    const plan = planWeek(items, week((i) => (i === 1 ? { occasion: 'formal' } : {})));
    expect(plan[1].garmentIds).toBeNull();
    expect(plan[1].reason).toMatch(/Te falta/);
  });
});
