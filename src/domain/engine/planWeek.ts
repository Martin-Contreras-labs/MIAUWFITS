import type { Garment } from '../models/garment';
import { mainPiece, outfitKey, suggestOutfits } from './suggest';
import type { HistoryEntry, Preferences, SuggestContext } from './types';

export type PlanDayInput = {
  ctx: SuggestContext;
  /** Prendas de un día fijado: se respetan tal cual. */
  locked?: number[] | null;
  /** Combinaciones (claves) que no se quieren para ese día, p. ej. al pedir "Otra idea". */
  avoidKeys?: ReadonlySet<string>;
};

export type PlanDayResult = {
  date: string;
  garmentIds: number[] | null;
  key: string | null;
  locked: boolean;
  /** No alcanzó sin repetir prenda principal: se repitió una. */
  repeatedMain: boolean;
  /** Por qué no hay outfit ese día. */
  reason: string | null;
};

export type PlanOptions = {
  /** Lo ya usado (registro de uso). Lo planificado se agrega solo. */
  history?: HistoryEntry[];
  noRepeatDays?: number;
  prefs?: Preferences;
};

/**
 * Plan semanal: corre el motor día por día con el clima de cada día.
 * Los días fijados entran primero; los demás no repiten prenda principal en la semana
 * ni combinaciones dentro de la ventana de días sin repetir.
 */
export function planWeek(garments: Garment[], days: PlanDayInput[], options: PlanOptions = {}): PlanDayResult[] {
  const byId = new Map(garments.map((g) => [g.id, g]));
  const history: HistoryEntry[] = [...(options.history ?? [])];
  const usedMains = new Set<number>();
  const results = new Map<string, PlanDayResult>();

  const mainOf = (ids: number[]) => {
    const pieces = ids.map((id) => byId.get(id)).filter((g): g is Garment => Boolean(g));
    const main = pieces.find((p) => p.category === 'top' || p.category === 'onepiece');
    return main?.id ?? null;
  };

  for (const day of days) {
    if (!day.locked || day.locked.length === 0) continue;
    history.push({ date: day.ctx.date, garmentIds: day.locked });
    const main = mainOf(day.locked);
    if (main !== null) usedMains.add(main);
    results.set(day.ctx.date, {
      date: day.ctx.date,
      garmentIds: day.locked,
      key: [...day.locked].sort((a, b) => a - b).join('-'),
      locked: true,
      repeatedMain: false,
      reason: null,
    });
  }

  for (const day of days) {
    if (results.has(day.ctx.date)) continue;
    const common = {
      history,
      noRepeatDays: options.noRepeatDays,
      prefs: options.prefs,
      exclude: day.avoidKeys,
      limit: 1,
    };
    let repeatedMain = false;
    let result = suggestOutfits(garments, day.ctx, { ...common, avoidMainIds: usedMains });
    if (!result.ok && usedMains.size > 0) {
      const relaxed = suggestOutfits(garments, day.ctx, common);
      if (relaxed.ok) {
        result = relaxed;
        repeatedMain = true;
      }
    }
    if (!result.ok) {
      results.set(day.ctx.date, {
        date: day.ctx.date,
        garmentIds: null,
        key: null,
        locked: false,
        repeatedMain: false,
        reason: result.reason,
      });
      continue;
    }
    const pick = result.suggestions[0];
    const ids = pick.garments.map((g) => g.id);
    history.push({ date: day.ctx.date, garmentIds: ids });
    usedMains.add(mainPiece(pick.garments).id);
    results.set(day.ctx.date, {
      date: day.ctx.date,
      garmentIds: ids,
      key: pick.key ?? outfitKey(pick.garments),
      locked: false,
      repeatedMain,
      reason: null,
    });
  }

  return days.map((d) => results.get(d.ctx.date)!);
}
