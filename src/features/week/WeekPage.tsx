import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { eligible } from '../../domain/engine/filter';
import { planWeek, type PlanDayInput } from '../../domain/engine/planWeek';
import type { Garment } from '../../domain/models/garment';
import { CLIMATES, OCCASIONS, labelOf, type Climate, type Occasion } from '../../domain/models/tags';
import { formatISODate, localISODate } from '../../domain/usage';
import { RAIN_THRESHOLD, weatherText } from '../../domain/weather';
import { listGarments } from '../../data/repositories/garments';
import {
  getLastOccasion,
  getManualClimate,
  getNoRepeatDays,
  getPreferences,
} from '../../data/repositories/settings';
import { listWearLogs } from '../../data/repositories/wear';
import { listPlan, savePlanDay, savePlanDays } from '../../data/repositories/weekPlans';
import { useLiveQuery } from '../../data/useLiveQuery';
import { EmptyState } from '../../ui/EmptyState';
import { CalendarIcon, LockIcon, RefreshIcon } from '../../ui/icons';
import { CollageCanvas, type GarmentLookup } from '../collage/CollageCanvas';
import { collageItems } from '../today/suggestionActions';
import { useTodayWeather } from '../today/useTodayWeather';
import { DaySheet } from './DaySheet';
import { brokenRefs, buildWeek, hasValidOutfit, weekDates, type DayOverride, type WeekDay } from './weekContext';

const weekday = new Intl.DateTimeFormat('es-CL', { weekday: 'long', timeZone: 'UTC' });
function dayTitle(date: string, index: number): string {
  if (index === 0) return 'Hoy';
  if (index === 1) return 'Mañana';
  const [y, m, d] = date.split('-').map(Number);
  const name = weekday.format(new Date(Date.UTC(y, m - 1, d)));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const deg = (n: number) => `${Math.round(n)}°`;

export function WeekPage() {
  const today = localISODate();
  const dates = weekDates(today);
  const garments = useLiveQuery(listGarments, []);
  const logs = useLiveQuery(listWearLogs, []);
  const rows = useLiveQuery(() => listPlan(dates[0], dates[6]), [today]);
  const settings = useLiveQuery(
    async () => ({
      occasion: await getLastOccasion(),
      manual: await getManualClimate(today),
      noRepeatDays: await getNoRepeatDays(),
      prefs: await getPreferences(),
    }),
    [today],
  );
  const { state: weather } = useTodayWeather(today);
  const [editing, setEditing] = useState<WeekDay | null>(null);
  const [busy, setBusy] = useState(false);
  const attempted = useRef<string>('');

  const forecast = useMemo(
    () => (weather.status === 'done' && weather.ok ? weather.forecast.days : []),
    [weather],
  );
  const active = useMemo(() => (garments ?? []).filter((g) => g.archived === 0), [garments]);
  const lookup = useMemo<GarmentLookup>(
    () => new Map((garments ?? []).map((g) => [g.id, { name: g.name, imageId: g.imageId }])),
    [garments],
  );
  const ready = garments !== undefined && logs !== undefined && rows !== undefined && settings !== undefined && weather.status === 'done';

  const days = useMemo(
    () =>
      ready
        ? buildWeek(today, forecast, rows, {
            occasion: settings.occasion,
            fallbackClimate: settings.manual ?? 'mild',
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, today, forecast, rows, settings],
  );

  /**
   * Recalcula los días de `targets`; los demás quedan como están (se pasan como fijos al motor
   * para que los nuevos no repitan su prenda principal).
   */
  const run = useCallback(
    async (targets: Set<string>, opts: { avoid?: Record<string, string>; overrides?: Record<string, DayOverride> } = {}) => {
      if (!ready || !garments) return;
      const week = buildWeek(
        today,
        forecast,
        rows,
        { occasion: settings.occasion, fallbackClimate: settings.manual ?? 'mild' },
        opts.overrides,
      );
      const inputs: PlanDayInput[] = week.map((d) => {
        const keep = !targets.has(d.date) && hasValidOutfit(d.row, garments);
        const avoidKey = opts.avoid?.[d.date];
        return {
          ctx: d.ctx,
          locked: keep ? d.row!.garmentIds : null,
          avoidKeys: avoidKey ? new Set([avoidKey]) : undefined,
        };
      });
      const results = planWeek(garments, inputs, {
        history: logs.filter((l) => l.date < today).map((l) => ({ date: l.date, garmentIds: l.garmentIds })),
        noRepeatDays: settings.noRepeatDays,
        prefs: settings.prefs,
      });
      await savePlanDays(
        week
          .map((d, i) => ({ d, r: results[i] }))
          .filter(({ d }) => targets.has(d.date))
          .map(({ d, r }) => ({
            date: d.date,
            change: {
              garmentIds: r.garmentIds,
              reason: r.reason,
              repeatedMain: r.repeatedMain,
              occasion: d.ctx.occasion,
              climate: d.climateSource === 'manual' ? d.ctx.climate : null,
              // Un día fijado cuyas prendas ya no existen se desbloquea al regenerarse.
              ...(d.row?.locked && !hasValidOutfit(d.row, garments) ? { locked: 0 as const } : {}),
            },
          })),
      );
    },
    [ready, garments, logs, rows, settings, forecast, today],
  );

  // Completa sola los días que faltan o que tienen prendas que ya no están.
  useEffect(() => {
    if (!ready || active.length === 0 || busy) return;
    const signature = active.map((g) => `${g.id}:${g.updatedAt}`).join(',');
    const missing = days.filter(
      (d) => !d.row || brokenRefs(d.row, garments) || (d.row.garmentIds === null && attempted.current !== signature),
    );
    if (missing.length === 0) return;
    attempted.current = signature;
    setBusy(true);
    run(new Set(missing.map((d) => d.date))).finally(() => setBusy(false));
  }, [ready, days, active, garments, busy, run]);

  const regenerateAll = async () => {
    setBusy(true);
    try {
      await run(new Set(days.filter((d) => !d.row?.locked || !hasValidOutfit(d.row, garments!)).map((d) => d.date)));
    } finally {
      setBusy(false);
    }
  };

  const otherIdea = async (d: WeekDay) => {
    if (!d.row?.garmentIds) return run(new Set([d.date]));
    const key = [...d.row.garmentIds].sort((a, b) => a - b).join('-');
    await run(new Set([d.date]), { avoid: { [d.date]: key } });
  };

  const header = (
    <>
      <h1 className="page-title">Semana</h1>
      <p className="page-subtitle">Un outfit para cada uno de los próximos 7 días</p>
    </>
  );

  if (garments !== undefined && active.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={<CalendarIcon size={40} />}
          title="Planifica tu semana"
          text="Agrega prendas a tu armario y aquí verás un outfit para cada día según el pronóstico."
        >
          <Link to="/prenda/nueva" className="btn btn--primary">
            Agregar una prenda
          </Link>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="week-toolbar">
        <button type="button" className="btn btn--secondary" onClick={regenerateAll} disabled={!ready || busy}>
          <RefreshIcon size={18} /> Regenerar semana
        </button>
        <span className="week-toolbar__hint">Los días fijados no cambian.</span>
      </div>
      {weather.status === 'done' && !weather.ok && (
        <p className="notice" role="status" style={{ marginTop: 12 }}>
          Sin pronóstico: se usa {labelOf(CLIMATES, settings?.manual ?? 'mild').toLowerCase()} para todos los días. Puedes cambiar el
          clima de cada día.
        </p>
      )}

      <ol className="week-list" aria-busy={!ready || busy}>
        {days.map((d, i) => (
          <PlanDayCard
            key={d.date}
            day={d}
            title={dayTitle(d.date, i)}
            garments={garments ?? []}
            lookup={lookup}
            disabled={busy}
            onToggleLock={() => savePlanDay(d.date, { locked: d.row?.locked ? 0 : 1 })}
            onOtherIdea={async () => {
              setBusy(true);
              try {
                await otherIdea(d);
              } finally {
                setBusy(false);
              }
            }}
            onEdit={() => setEditing(d)}
          />
        ))}
      </ol>

      {editing && (
        <DaySheet
          title={`${dayTitle(editing.date, dates.indexOf(editing.date))} ${formatISODate(editing.date)}`}
          occasion={editing.ctx.occasion}
          climate={editing.climateSource === 'manual' ? editing.ctx.climate : null}
          hasForecast={editing.forecast !== null}
          onClose={() => setEditing(null)}
          onSave={async (change: { occasion: Occasion; climate: Climate | null }) => {
            const date = editing.date;
            setEditing(null);
            setBusy(true);
            try {
              await savePlanDay(date, { occasion: change.occasion, climate: change.climate, locked: 0 });
              await run(new Set([date]), { overrides: { [date]: change } });
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </>
  );
}

type CardProps = {
  day: WeekDay;
  title: string;
  garments: Garment[];
  lookup: GarmentLookup;
  disabled: boolean;
  onToggleLock: () => void;
  onOtherIdea: () => void;
  onEdit: () => void;
};

function PlanDayCard({ day, title, garments, lookup, disabled, onToggleLock, onOtherIdea, onEdit }: CardProps) {
  const pieces = (day.row?.garmentIds ?? [])
    .map((id) => garments.find((g) => g.id === id))
    .filter((g): g is Garment => Boolean(g));
  const items = useMemo(() => collageItems(pieces), [day.row?.garmentIds?.join('-'), garments.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = day.row?.locked === 1;
  const borrowed = pieces.filter((p) => p.category !== 'accessory' && !eligible(p, day.ctx));
  const f = day.forecast;
  const rainy = day.climateSource !== 'manual' && (f?.rainProb ?? 0) >= RAIN_THRESHOLD;

  return (
    <li className={`plan-day${locked ? ' plan-day--locked' : ''}`} aria-label={`${title}, ${formatISODate(day.date)}`}>
      <div className="plan-day__head">
        <div>
          <h2 className="plan-day__title">
            {title} <span>{formatISODate(day.date)}</span>
          </h2>
          <p className="plan-day__weather">
            {f && day.climateSource !== 'manual'
              ? `${weatherText(f.code)} · ${deg(f.tempMaxC)} / ${deg(f.tempMinC)}${rainy ? ` · Lluvia ${Math.round(f.rainProb)} %` : ''}`
              : day.climateSource === 'manual'
                ? 'Clima elegido a mano'
                : 'Sin pronóstico'}
          </p>
        </div>
        <div className="plan-day__chips">
          <span className="chip">{labelOf(CLIMATES, day.ctx.climate)}</span>
          <span className="chip">{labelOf(OCCASIONS, day.ctx.occasion)}</span>
        </div>
      </div>

      {pieces.length > 0 ? (
        <div className="plan-day__outfit">
          <CollageCanvas items={items} garments={lookup} className="collage--thumb" label={`Outfit de ${title}`} />
          <div className="plan-day__names">
            <p>{pieces.map((p) => p.name).join(' · ')}</p>
            {borrowed.length > 0 && (
              <p className="plan-day__note">
                Para variar: {borrowed.map((p) => p.name).join(' y ')} no calza exacto con el clima o la ocasión.
              </p>
            )}
            {day.row?.repeatedMain && (
              <p className="plan-day__note">Repite la prenda principal de otro día: agrega más partes superiores para variar.</p>
            )}
          </div>
        </div>
      ) : (
        <p className="notice" role="status" style={{ margin: 0 }}>
          {day.row?.reason ?? 'Armando el outfit…'}
        </p>
      )}

      <div className="plan-day__actions">
        <button
          type="button"
          className="btn btn--secondary"
          aria-pressed={locked}
          onClick={onToggleLock}
          disabled={disabled || pieces.length === 0}
        >
          <LockIcon size={16} open={!locked} /> {locked ? 'Fijado' : 'Fijar'}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onOtherIdea} disabled={disabled || locked}>
          Otra idea
        </button>
        <button type="button" className="btn btn--secondary" onClick={onEdit} disabled={disabled}>
          Cambiar
        </button>
      </div>
    </li>
  );
}
