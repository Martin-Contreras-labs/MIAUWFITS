import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { eligible } from '../../domain/engine/filter';
import { outfitKey, suggestOutfits } from '../../domain/engine/suggest';
import type { Suggestion, SuggestContext } from '../../domain/engine/types';
import { OCCASIONS, type Climate } from '../../domain/models/tags';
import { localISODate } from '../../domain/usage';
import { climateOfDay, seasonOf } from '../../domain/weather';
import { listGarments } from '../../data/repositories/garments';
import { listOutfits } from '../../data/repositories/outfits';
import {
  getLastOccasion,
  getManualClimate,
  getNoRepeatDays,
  getPreferences,
  setLastOccasion,
  setManualClimate,
} from '../../data/repositories/settings';
import { listWearLogs, undoWearLog } from '../../data/repositories/wear';
import { listPlan } from '../../data/repositories/weekPlans';
import { addDays } from '../../domain/usage';
import { hasValidOutfit } from '../week/weekContext';
import { useLiveQuery } from '../../data/useLiveQuery';
import { ChipGroup } from '../../ui/ChipGroup';
import { useUser } from '../../ui/RequireUser';
import { EmptyState } from '../../ui/EmptyState';
import { HangerIcon, RefreshIcon } from '../../ui/icons';
import { CollageCanvas, type GarmentLookup } from '../collage/CollageCanvas';
import { ClimateSheet } from './ClimateSheet';
import { SuggestionCard } from './SuggestionCard';
import { giveFeedback, saveSuggestion, wearSuggestion } from './suggestionActions';
import { useTodayWeather } from './useTodayWeather';
import { WeatherCard } from './WeatherCard';

const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function formatToday(date: Date): string {
  const text = dateFormatter.format(date).replace(',', '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function TodayPage() {
  const navigate = useNavigate();
  const user = useUser();
  const today = localISODate();
  const garments = useLiveQuery(listGarments, []);
  const logs = useLiveQuery(listWearLogs, []);
  const outfits = useLiveQuery(listOutfits, []);
  const plan = useLiveQuery(() => listPlan(today, addDays(today, 6)), [today]);
  const settings = useLiveQuery(
    async () => ({
      manual: await getManualClimate(today),
      occasion: await getLastOccasion(),
      noRepeatDays: await getNoRepeatDays(),
      prefs: await getPreferences(),
    }),
    [today],
  );
  const { state: weather, refresh } = useTodayWeather(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  const active = garments?.filter((g) => g.archived === 0) ?? [];
  const lookup = useMemo<GarmentLookup>(
    () => new Map((garments ?? []).map((g) => [g.id, { name: g.name, imageId: g.imageId }])),
    [garments],
  );

  const day = weather.status !== 'loading' && weather.ok ? (weather.forecast.days.find((d) => d.date === today) ?? null) : null;
  const currentC = weather.status !== 'loading' && weather.ok ? weather.forecast.currentC : null;
  const manual = settings?.manual ?? null;
  const climate: Climate | null = manual ?? (day ? climateOfDay(day) : null);
  const occasion = settings?.occasion ?? 'casual';

  // Outfit del plan semanal para hoy: va primero.
  const todayRow = plan?.find((p) => p.date === today);
  const planned = useMemo<Suggestion | null>(() => {
    if (!garments || !hasValidOutfit(todayRow, garments)) return null;
    const pieces = todayRow!.garmentIds!.map((id) => garments.find((g) => g.id === id)!);
    const key = [...todayRow!.garmentIds!].sort((a, b) => a - b).join('-');
    return { key, garments: pieces, score: 1, parts: { climate: 1, occasion: 1, color: 1, rotation: 1, style: 1 } };
  }, [garments, todayRow]);
  const plannedKey = planned?.key ?? null;

  const ctx = useMemo<SuggestContext | null>(
    () =>
      climate && {
        date: today,
        climate,
        rainProb: manual ? 0 : (day?.rainProb ?? 0),
        occasion,
        season: seasonOf(today),
      },
    [today, climate, manual, day, occasion],
  );

  const result = useMemo(() => {
    if (!garments || !logs || !settings || !ctx) return null;
    // Lo que ya se puso hoy no vuelve a salir como otra idea.
    const wornKeys = logs
      .filter((l) => l.date === today)
      .map((l) => outfitKey(garments.filter((g) => g.category !== 'accessory' && l.garmentIds.includes(g.id))));
    // Lo usado y lo planificado para los próximos días cuenta para no repetir (el plan de hoy no).
    const history = [
      ...logs.map((l) => ({ date: l.date, garmentIds: l.garmentIds })),
      ...(plan ?? [])
        .filter((p) => p.date !== today && p.garmentIds)
        .map((p) => ({ date: p.date, garmentIds: p.garmentIds! })),
    ];
    return suggestOutfits(garments, ctx, {
      history,
      noRepeatDays: settings.noRepeatDays,
      prefs: settings.prefs,
      borrow: 'all',
      exclude: new Set([...dismissed, ...wornKeys, ...(plannedKey ? [plannedKey] : [])]),
    });
  }, [garments, logs, settings, ctx, today, dismissed, plan, plannedKey]);

  const todayLogs = (logs ?? []).filter((l) => l.date === today);
  const plannedWorn = planned !== null && todayLogs.some((l) => planned.garments.every((g) => l.garmentIds.includes(g.id)));
  const cards: Suggestion[] = [
    ...(planned && !plannedWorn && !dismissed.has(planned.key) ? [planned] : []),
    ...(result?.ok ? result.suggestions : []),
  ];
  const wornOutfit = todayLogs
    .map((l) => ({ log: l, outfit: outfits?.find((o) => o.id === l.outfitId) }))
    .find((x) => x.outfit);

  const dismiss = async (s: Suggestion) => {
    await giveFeedback(s, 'dismiss');
    setDismissed((prev) => new Set(prev).add(s.key));
  };

  const loadingWeather = weather.status === 'loading' && !manual;

  return (
    <>
      <h1 className="page-title">Hola, {user.name}</h1>
      <p className="page-subtitle">{formatToday(new Date())}</p>

      {garments !== undefined && active.length === 0 && (
        <EmptyState
          icon={<HangerIcon size={40} />}
          title="Tu armario está vacío"
          text="Cuando agregues prendas, aquí verás los outfits sugeridos para el clima y la ocasión de hoy."
        >
          <Link to="/prenda/nueva" className="btn btn--primary">
            Agregar mi primera prenda
          </Link>
        </EmptyState>
      )}

      {active.length > 0 && settings && (
        <>
          <div className="today-weather">
            <WeatherCard
              state={weather}
              day={day}
              currentC={currentC}
              manual={manual}
              climate={climate}
              onOpen={() => setSheetOpen(true)}
            />
            {!manual && weather.status !== 'loading' && (
              <button type="button" className="icon-button" aria-label="Actualizar clima" onClick={refresh}>
                <RefreshIcon size={20} />
              </button>
            )}
          </div>

          <div className="section">
            <ChipGroup
              legend="Ocasión"
              options={OCCASIONS}
              value={occasion}
              scroll
              onChange={(o) => {
                setDismissed(new Set());
                void setLastOccasion(o);
              }}
            />
          </div>

          {wornOutfit?.outfit && (
            <section className="section" aria-labelledby="hoy-llevas">
              <h2 className="section__title" id="hoy-llevas">
                Hoy llevas
              </h2>
              <div className="card worn-today">
                <Link to={`/outfit/${wornOutfit.outfit.id}`} className="worn-today__link">
                  <CollageCanvas
                    items={wornOutfit.outfit.items}
                    garments={lookup}
                    className="collage--thumb"
                    label={`Collage de ${wornOutfit.outfit.name}`}
                  />
                  <span>
                    <strong>{wornOutfit.outfit.name}</strong>
                    <span className="page-subtitle">✓ Registrado como usado hoy</span>
                  </span>
                </Link>
                <button type="button" className="link-button" onClick={() => undoWearLog(wornOutfit.log.id)}>
                  Deshacer
                </button>
              </div>
            </section>
          )}

          <section className="section" aria-labelledby="sugerencias">
            <h2 className="section__title" id="sugerencias">
              {wornOutfit ? 'Otras ideas' : 'Sugerencias para hoy'}
            </h2>

            {!climate && !loadingWeather && (
              <div className="card climate-prompt">
                <p style={{ margin: 0 }}>Sin clima no podemos sugerir. ¿Cómo está el día?</p>
                <div className="climate-prompt__buttons">
                  {(['hot', 'mild', 'cold'] as const).map((c) => (
                    <button key={c} type="button" className="btn btn--secondary" onClick={() => setManualClimate(today, c)}>
                      {c === 'hot' ? 'Calor' : c === 'mild' ? 'Templado' : 'Frío'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loadingWeather && !climate && <div className="suggestion suggestion--placeholder" aria-busy="true" />}

            {cards.length === 0 && result && !result.ok && (
              <div className="notice" role="status">
                {wornOutfit && dismissed.size === 0 ? 'No quedan más ideas para hoy con estas prendas.' : result.reason}
                {dismissed.size > 0 && (
                  <button type="button" className="link-button" onClick={() => setDismissed(new Set())}>
                    Ver de nuevo las descartadas
                  </button>
                )}
              </div>
            )}

            {cards.length > 0 && (
              <div className="suggestion-carousel">
                {cards.map((s, i) => (
                  <SuggestionCard
                    key={s.key}
                    suggestion={s}
                    index={i}
                    total={cards.length}
                    badge={s === planned ? 'De tu plan' : undefined}
                    borrowed={ctx ? s.garments.filter((g) => g.category !== 'accessory' && !eligible(g, ctx)) : []}
                    lookup={lookup}
                    onDismiss={() => dismiss(s)}
                    onSave={async () => {
                      const id = await saveSuggestion(s, occasion, today);
                      navigate(`/outfit/${id}/editar`);
                    }}
                    onWear={async () => {
                      await wearSuggestion(s, occasion, today);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {sheetOpen && (
        <ClimateSheet
          value={manual}
          canUseForecast={day !== null}
          onClose={() => setSheetOpen(false)}
          onChoose={async (c) => {
            await setManualClimate(today, c);
            setDismissed(new Set());
            setSheetOpen(false);
          }}
        />
      )}
    </>
  );
}
