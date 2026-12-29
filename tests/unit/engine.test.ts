import { describe, expect, it } from 'vitest';
import type { Garment } from '../../src/domain/models/garment';
import { colorHarmony, isSaturatedColor } from '../../src/domain/engine/colorHarmony';
import { formalityOk, patternOk, saturationOk, styleOk } from '../../src/domain/engine/rules';
import { applyFeedback, preferenceKeys, rotationOf } from '../../src/domain/engine/score';
import { isRecentRepeat, normalizeNoRepeatDays, suggestOutfits } from '../../src/domain/engine/suggest';
import type { HistoryEntry, SuggestContext } from '../../src/domain/engine/types';
import { hexToRgb, rgbToHsl } from '../../src/domain/colors';
import { addDays } from '../../src/domain/usage';

let nextId = 1;
function g(partial: Partial<Garment> & Pick<Garment, 'category'>): Garment {
  const id = nextId++;
  return {
    id,
    userId: 2,
    name: `${partial.category}-${id}`,
    climates: ['mild'],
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

const ctx: SuggestContext = { date: '2026-11-30', climate: 'mild', rainProb: 0, occasion: 'casual', season: 'spring' };

/** Armario chico pero variado: 4 superiores, 3 inferiores, 2 calzados, 1 abrigo apto para lluvia. */
function closet() {
  return [
    g({ category: 'top', primaryColor: '#FFFFFF' }),
    g({ category: 'top', primaryColor: '#E8A0BF', colorFamily: 'pastel' }),
    g({ category: 'top', primaryColor: '#202020' }),
    g({ category: 'top', primaryColor: '#9AA9C8', colorFamily: 'cool' }),
    g({ category: 'bottom', primaryColor: '#3B4E7A', colorFamily: 'cool' }),
    g({ category: 'bottom', primaryColor: '#1A1A1A' }),
    g({ category: 'bottom', primaryColor: '#D8C3A5' }),
    g({ category: 'shoes', primaryColor: '#FFFFFF' }),
    g({ category: 'shoes', primaryColor: '#111111', rainProof: true }),
    g({ category: 'outerwear', primaryColor: '#B48A6A', colorFamily: 'earth', warmth: 4, climates: ['mild', 'cold'], rainProof: true }),
  ];
}

describe('armonía de color', () => {
  it('neutros + un acento es lo mejor', () => {
    expect(colorHarmony(['#FFFFFF', '#111111', '#E04060'])).toBe(1);
  });
  it('todo neutro es seguro', () => {
    expect(colorHarmony(['#FFFFFF', '#111111', '#808080'])).toBeCloseTo(0.85);
  });
  it('análogos y complementarios combinan; dos intensos que chocan, no', () => {
    expect(colorHarmony(['#D02030', '#D06020'])).toBeGreaterThanOrEqual(0.85); // rojo + naranjo
    expect(colorHarmony(['#2040C0', '#C08020'])).toBeGreaterThanOrEqual(0.8); // azul + ocre
    expect(colorHarmony(['#20C040', '#C020C0'])).toBeGreaterThanOrEqual(0.8); // verde + magenta (complementarios)
    expect(colorHarmony(['#20B040', '#D02030'])).toBeLessThan(0.3); // verde + rojo a ~125°
  });
  it('pastel no cuenta como intenso', () => {
    expect(isSaturatedColor(rgbToHsl(hexToRgb('#FADADD')))).toBe(false);
    expect(isSaturatedColor(rgbToHsl(hexToRgb('#D02030')))).toBe(true);
  });
});

describe('reglas de sentido', () => {
  it('formalidad: máximo 1 punto de diferencia', () => {
    expect(formalityOk([g({ category: 'top', formality: 2 }), g({ category: 'bottom', formality: 3 })])).toBe(true);
    expect(formalityOk([g({ category: 'top', formality: 1 }), g({ category: 'bottom', formality: 3 })])).toBe(false);
  });
  it('máximo una pieza estampada', () => {
    const p = (pattern: Garment['pattern']) => g({ category: 'top', pattern });
    expect(patternOk([p('patterned'), p('plain')])).toBe(true);
    expect(patternOk([p('patterned'), p('patterned')])).toBe(false);
  });
  it('máximo dos colores intensos', () => {
    const c = (primaryColor: string) => g({ category: 'top', primaryColor });
    expect(saturationOk([c('#D02030'), c('#2040C0'), c('#FFFFFF')])).toBe(true);
    expect(saturationOk([c('#D02030'), c('#2040C0'), c('#20B040')])).toBe(false);
    expect(saturationOk([c('#D02030'), c('#C81E2E'), c('#D42838')])).toBe(true); // mismo rojo: tono sobre tono
  });
  it('estilos: comparten uno, o hay comodín minimal/clásico', () => {
    const s = (...styles: Garment['styles']) => g({ category: 'top', styles });
    expect(styleOk([s('streetwear'), s('streetwear', 'oversize')])).toBe(true);
    expect(styleOk([s('boho'), s('sporty')])).toBe(false);
    expect(styleOk([s('boho'), s('minimal'), s('boho')])).toBe(true);
    expect(styleOk([s('boho'), s('classic'), s('sporty')])).toBe(false);
  });
});

describe('motor de sugerencias', () => {
  it('arma superior + inferior + calzado y devuelve hasta 5 con prendas principales distintas', () => {
    const result = suggestOutfits(closet(), ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(result.suggestions.length).toBeLessThanOrEqual(5);
    const mains = result.suggestions.map((s) => s.garments.find((p) => p.category === 'top')!.id);
    expect(new Set(mains).size).toBe(mains.length);
    for (const s of result.suggestions) {
      const cats = s.garments.map((p) => p.category);
      expect(cats).toContain('top');
      expect(cats).toContain('bottom');
      expect(cats).toContain('shoes');
      expect(cats).not.toContain('outerwear'); // templado y sin lluvia: sin abrigo
    }
    const scores = result.suggestions.map((s) => s.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('acepta enterizos como base', () => {
    const items = [g({ category: 'onepiece' }), g({ category: 'shoes' })];
    const result = suggestOutfits(items, ctx);
    expect(result.ok && result.suggestions[0].garments.map((p) => p.category)).toEqual(['onepiece', 'shoes']);
  });

  it('con frío agrega abrigo', () => {
    const items = closet().map((x) => ({ ...x, climates: ['cold' as const] }));
    const result = suggestOutfits(items, { ...ctx, climate: 'cold' });
    expect(result.ok).toBe(true);
    if (result.ok) for (const s of result.suggestions) expect(s.garments.some((p) => p.category === 'outerwear')).toBe(true);
  });

  it('con lluvia ≥ 50 % exige calzado o abrigo apto para lluvia', () => {
    const items = [
      g({ category: 'top' }),
      g({ category: 'bottom' }),
      g({ category: 'shoes' }),
      g({ category: 'outerwear', warmth: 3 }),
    ];
    const blocked = suggestOutfits(items, { ...ctx, rainProb: 70 });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toMatch(/lluvia/);

    items[2] = { ...items[2], rainProof: true };
    const ok = suggestOutfits(items, { ...ctx, rainProb: 70 });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.suggestions[0].garments.some((p) => p.rainProof)).toBe(true);
  });

  it('con lluvia y calzado común, suma un abrigo apto para lluvia', () => {
    const coat = g({ category: 'outerwear', warmth: 3, rainProof: true });
    const items = [g({ category: 'top' }), g({ category: 'bottom' }), g({ category: 'shoes' }), coat];
    const result = suggestOutfits(items, { ...ctx, rainProb: 60 });
    expect(result.ok && result.suggestions[0].garments.map((p) => p.id)).toContain(coat.id);
  });

  it('filtro duro: no usa archivadas ni prendas de otra ocasión, clima o temporada', () => {
    const top = g({ category: 'top' });
    const items = [
      top,
      g({ category: 'top', archived: 1 }),
      g({ category: 'top', occasions: ['formal'] }),
      g({ category: 'top', climates: ['hot'] }),
      g({ category: 'top', seasons: ['winter'] }),
      g({ category: 'bottom' }),
      g({ category: 'shoes' }),
    ];
    const result = suggestOutfits(items, ctx);
    expect(result.ok && result.suggestions.map((s) => s.garments[0].id)).toEqual([top.id]);
  });

  it('explica qué falta cuando no se puede armar nada', () => {
    const result = suggestOutfits([g({ category: 'top' })], ctx);
    expect(result).toEqual({ ok: false, reason: 'Te falta parte inferior y calzado para este clima y ocasión.' });
  });

  it('descarta combinaciones que rompen las reglas', () => {
    const items = [
      g({ category: 'top', pattern: 'patterned' }),
      g({ category: 'bottom', pattern: 'patterned' }),
      g({ category: 'shoes' }),
    ];
    const result = suggestOutfits(items, ctx);
    expect(result.ok).toBe(false);
  });

  it('prefiere prendas olvidadas (rotación)', () => {
    const a = g({ category: 'top' });
    const b = g({ category: 'top' });
    const items = [a, b, g({ category: 'bottom' }), g({ category: 'bottom' }), g({ category: 'shoes' })];
    const history: HistoryEntry[] = [{ date: '2026-11-22', garmentIds: [a.id] }];
    const result = suggestOutfits(items, ctx, { history });
    expect(result.ok && result.suggestions[0].garments[0].id).toBe(b.id);
    expect(rotationOf('2026-11-29', '2026-11-30')).toBeCloseTo(1 / 14);
    expect(rotationOf(null, '2026-11-30')).toBe(1);
  });

  it('aprende de "Me gusta" y "Descartar"', () => {
    const pastelTop = g({ category: 'top', primaryColor: '#FADADD', colorFamily: 'pastel' });
    const coolTop = g({ category: 'top', primaryColor: '#9AA9C8', colorFamily: 'cool' });
    const rest = [g({ category: 'bottom' }), g({ category: 'shoes' })];
    const items = [pastelTop, coolTop, ...rest];
    let prefs = {};
    prefs = applyFeedback(prefs, [coolTop, ...rest], 'dismiss');
    prefs = applyFeedback(prefs, [pastelTop, ...rest], 'like');
    expect(prefs).toMatchObject({ [preferenceKeys([pastelTop, ...rest])[0]]: 1 });
    const result = suggestOutfits(items, ctx, { prefs });
    expect(result.ok && result.suggestions[0].garments[0].id).toBe(pastelTop.id);
  });

  it('respeta los descartes de la sesión', () => {
    const items = [g({ category: 'top' }), g({ category: 'bottom' }), g({ category: 'shoes' })];
    const first = suggestOutfits(items, ctx);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const again = suggestOutfits(items, ctx, { exclude: new Set([first.suggestions[0].key]) });
    expect(again.ok).toBe(false);
  });

  it('agrega como máximo 2 accesorios', () => {
    const items = [
      g({ category: 'top' }),
      g({ category: 'bottom' }),
      g({ category: 'shoes' }),
      g({ category: 'accessory' }),
      g({ category: 'accessory' }),
      g({ category: 'accessory' }),
    ];
    const result = suggestOutfits(items, ctx);
    expect(result.ok && result.suggestions[0].garments.filter((p) => p.category === 'accessory').length).toBe(2);
  });
});

describe('límite de días elegido', () => {
  it('ventana de 5 días hacia atrás y hacia adelante', () => {
    const h: HistoryEntry[] = [{ date: '2026-11-26', garmentIds: [1, 2, 9] }];
    expect(isRecentRepeat([1, 2], '2026-11-30', h, 5)).toBe(true); // hace 4 días
    expect(isRecentRepeat([1, 2], '2026-12-01', h, 5)).toBe(false); // hace 5 días: ya se puede
    expect(isRecentRepeat([1, 2], '2026-11-30', h, 4)).toBe(false); // ajustado a 4
    expect(isRecentRepeat([1, 3], '2026-11-30', h, 5)).toBe(false); // otra combinación
  });

  it('simulando 15 días seguidos usando la primera sugerencia, ninguna base se repite antes de 5 días', () => {
    const items = closet();
    const history: HistoryEntry[] = [];
    const worn: Array<{ date: string; base: string }> = [];
    for (let i = 0; i < 15; i++) {
      const date = addDays('2026-11-01', i);
      const result = suggestOutfits(items, { ...ctx, date }, { history, noRepeatDays: 5 });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const pick = result.suggestions[0].garments;
      const base = pick
        .filter((p) => p.category === 'top' || p.category === 'bottom')
        .map((p) => p.id)
        .sort()
        .join('-');
      for (const w of worn) {
        if (w.base === base) {
          const gap = (Date.parse(date) - Date.parse(w.date)) / 86_400_000;
          expect(gap).toBeGreaterThanOrEqual(5);
        }
      }
      worn.push({ date, base });
      history.push({ date, garmentIds: pick.map((p) => p.id) });
    }
  });

  it('avisa cuando todas las combinaciones se usaron hace poco', () => {
    const items = [g({ category: 'top' }), g({ category: 'bottom' }), g({ category: 'shoes' })];
    const history = [{ date: '2026-11-28', garmentIds: items.map((x) => x.id) }];
    // Sin límite (por defecto) se puede repetir; con 5 días elegidos, no.
    expect(suggestOutfits(items, ctx, { history }).ok).toBe(true);
    const result = suggestOutfits(items, ctx, { history, noRepeatDays: 5 });
    expect(result).toEqual({
      ok: false,
      reason: 'Ya usaste todas tus combinaciones posibles en los últimos 5 días. Agrega prendas o cambia la ocasión.',
    });
  });
});

describe('variedad', () => {
  it('el ajuste queda en 0 o entre 2 y 14 días', () => {
    expect([undefined, 'x', -3, 0, 1, 4, 99].map(normalizeNoRepeatDays)).toEqual([0, 0, 0, 0, 2, 4, 14]);
  });

  it('las sugerencias de una lista no usan todas el mismo pantalón', () => {
    const result = suggestOutfits(closet(), ctx);
    if (!result.ok) throw new Error(result.reason);
    const bottoms = result.suggestions.map((s) => s.garments.find((p) => p.category === 'bottom')!.id);
    expect(new Set(bottoms).size).toBeGreaterThan(1);
  });

  it('presta solo prendas que casi calzan: falla el clima o la ocasión, nunca ambas ni la temporada', () => {
    const own = g({ category: 'shoes' });
    const near = g({ category: 'shoes', occasions: ['work'] });
    const bad = [
      g({ category: 'shoes', occasions: ['work'], climates: ['hot'] }),
      g({ category: 'shoes', occasions: ['formal'] }),
      g({ category: 'shoes', occasions: ['work'], seasons: ['winter'] }),
      g({ category: 'shoes', occasions: ['work'], archived: 1 }),
    ];
    const items = [g({ category: 'top' }), g({ category: 'bottom' }), own, near, ...bad];
    const shoesOf = (history: HistoryEntry[]) => {
      const result = suggestOutfits(items, ctx, { history, borrow: 'all' });
      return result.ok ? result.suggestions[0].garments.find((p) => p.category === 'shoes')!.id : null;
    };
    expect(shoesOf([])).toBe(own.id); // primero lo que sí calza
    expect(shoesOf([{ date: '2026-11-29', garmentIds: [own.id] }])).toBe(near.id); // ayer ya la usó
    const onlyBad = suggestOutfits(items.filter((x) => x !== own && x !== near), ctx, { borrow: 'all' });
    expect(onlyBad.ok).toBe(false);
  });
});
