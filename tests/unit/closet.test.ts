import { describe, expect, it } from 'vitest';
import { NO_FILTERS, countActiveFilters, filterGarments, normalizeText } from '../../src/domain/closetFilter';
import { emptyDraft, normalizeDraft, validateDraft, type Garment } from '../../src/domain/models/garment';

let nextId = 1;
function garment(over: Partial<Garment>): Garment {
  return {
    ...emptyDraft('top'),
    id: nextId++,
    userId: 2,
    name: 'Prenda',
    climates: ['mild'],
    occasions: ['casual'],
    imageId: 1,
    thumbId: 2,
    createdAt: 0,
    updatedAt: 0,
    archived: 0,
    ...over,
  };
}

const closet = [
  garment({ name: 'Polera blanca', primaryColor: '#FAFAFA', climates: ['hot', 'mild'] }),
  garment({ name: 'Polera lila', primaryColor: '#C8A2C8', colorFamily: 'pastel', styles: ['minimal'] }),
  garment({ name: 'Abrigo camel', category: 'outerwear', primaryColor: '#B48A6A', climates: ['cold'], brand: 'Zara', colorFamily: 'earth' }),
  garment({ name: 'Jeans negro', category: 'bottom', primaryColor: '#141416', occasions: ['casual', 'work'] }),
  garment({ name: 'Archivada', archived: 1 }),
];

describe('filtros del armario', () => {
  it('sin filtros muestra todo menos lo archivado', () => {
    expect(filterGarments(closet, NO_FILTERS)).toHaveLength(4);
  });

  it('filtra por categoría', () => {
    const r = filterGarments(closet, { ...NO_FILTERS, category: 'outerwear' });
    expect(r.map((g) => g.name)).toEqual(['Abrigo camel']);
  });

  it('dentro de un grupo usa O, entre grupos usa Y', () => {
    const r = filterGarments(closet, { ...NO_FILTERS, climates: ['hot', 'cold'] });
    expect(r.map((g) => g.name)).toEqual(['Polera blanca', 'Abrigo camel']);
    const r2 = filterGarments(closet, { ...NO_FILTERS, climates: ['mild'], occasions: ['work'] });
    expect(r2.map((g) => g.name)).toEqual(['Jeans negro']);
  });

  it('busca por nombre, marca y color sin importar tildes', () => {
    expect(filterGarments(closet, NO_FILTERS, 'zara').map((g) => g.name)).toEqual(['Abrigo camel']);
    expect(filterGarments(closet, NO_FILTERS, 'LILA').map((g) => g.name)).toEqual(['Polera lila']);
    expect(filterGarments(closet, NO_FILTERS, 'negro jeans').map((g) => g.name)).toEqual(['Jeans negro']);
    expect(normalizeText('Frío')).toBe('frio');
  });

  it('cuenta filtros activos', () => {
    expect(countActiveFilters({ ...NO_FILTERS, climates: ['hot'], styles: ['boho', 'minimal'] })).toBe(3);
  });
});

describe('validación de prenda', () => {
  it('exige nombre, clima, ocasión y temporada', () => {
    const errors = validateDraft({ ...emptyDraft(), seasons: [] });
    expect(Object.keys(errors).sort()).toEqual(['climates', 'name', 'occasions', 'seasons']);
  });

  it('acepta una prenda completa y limpia los textos', () => {
    const draft = { ...emptyDraft(), name: '  Polera  ', climates: ['hot' as const], occasions: ['casual' as const], brand: '  ', formality: 7 };
    expect(validateDraft(draft)).toEqual({});
    const clean = normalizeDraft(draft);
    expect(clean.name).toBe('Polera');
    expect(clean.brand).toBe(undefined);
    expect(clean.formality).toBe(5);
  });

  it('rechaza precios no enteros', () => {
    const draft = { ...emptyDraft(), name: 'x', climates: ['hot' as const], occasions: ['casual' as const], price: 10.5 };
    expect(validateDraft(draft).price).toBeTruthy();
  });
});
