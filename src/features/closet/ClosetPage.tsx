import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { NO_FILTERS, countActiveFilters, filterGarments, type ClosetFilters } from '../../domain/closetFilter';
import { CATEGORIES, CLIMATES, COLOR_FAMILIES, OCCASIONS, SEASONS, STYLES, labelOf, type Category } from '../../domain/models/tags';
import { listGarments } from '../../data/repositories/garments';
import { listWearLogs } from '../../data/repositories/wear';
import { loadPendingGarment } from '../../data/repositories/garmentDraft';
import { localISODate, usageByGarment, usageLabel, usageOf } from '../../domain/usage';
import { useLiveQuery } from '../../data/useLiveQuery';
import { ChipGroup } from '../../ui/ChipGroup';
import { EmptyState } from '../../ui/EmptyState';
import { HangerIcon } from '../../ui/icons';
import { FilterSheet } from './FilterSheet';
import { GarmentCard } from './GarmentCard';

// Se recuerdan mientras la app esté abierta, para volver del detalle de una prenda sin perder los filtros.
let rememberedFilters: ClosetFilters = NO_FILTERS;
let rememberedQuery = '';

const CATEGORY_OPTIONS = [{ id: 'all', label: 'Todo' }, ...CATEGORIES] as const;

type ActiveChip = { key: string; label: string; remove: (f: ClosetFilters) => ClosetFilters };

function activeChips(f: ClosetFilters): ActiveChip[] {
  return [
    ...f.climates.map((v) => ({ key: `c-${v}`, label: labelOf(CLIMATES, v), remove: (x: ClosetFilters) => ({ ...x, climates: x.climates.filter((y) => y !== v) }) })),
    ...f.occasions.map((v) => ({ key: `o-${v}`, label: labelOf(OCCASIONS, v), remove: (x: ClosetFilters) => ({ ...x, occasions: x.occasions.filter((y) => y !== v) }) })),
    ...f.styles.map((v) => ({ key: `s-${v}`, label: labelOf(STYLES, v), remove: (x: ClosetFilters) => ({ ...x, styles: x.styles.filter((y) => y !== v) }) })),
    ...f.seasons.map((v) => ({ key: `t-${v}`, label: labelOf(SEASONS, v), remove: (x: ClosetFilters) => ({ ...x, seasons: x.seasons.filter((y) => y !== v) }) })),
    ...f.colorFamilies.map((v) => ({ key: `f-${v}`, label: labelOf(COLOR_FAMILIES, v), remove: (x: ClosetFilters) => ({ ...x, colorFamilies: x.colorFamilies.filter((y) => y !== v) }) })),
  ];
}

export function ClosetPage() {
  const garments = useLiveQuery(listGarments, []);
  const logs = useLiveQuery(listWearLogs, []);
  const usage = useMemo(() => usageByGarment(logs ?? []), [logs]);
  const today = localISODate();
  const [filters, setFiltersState] = useState<ClosetFilters>(rememberedFilters);
  const [query, setQueryState] = useState(rememberedQuery);
  const [sheetOpen, setSheetOpen] = useState(false);

  const setFilters = (f: ClosetFilters) => {
    rememberedFilters = f;
    setFiltersState(f);
  };
  const setQuery = (q: string) => {
    rememberedQuery = q;
    setQueryState(q);
  };

  const visible = useMemo(() => filterGarments(garments ?? [], filters, query), [garments, filters, query]);
  const total = useMemo(() => (garments ?? []).filter((g) => !g.archived).length, [garments]);
  const countFor = useCallback((f: ClosetFilters) => filterGarments(garments ?? [], f, query).length, [garments, query]);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const pending = useLiveQuery(loadPendingGarment, []);
  const activeCount = countActiveFilters(filters);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h1 className="page-title">Armario</h1>
        <span className="page-subtitle">{total === 1 ? '1 prenda' : `${total} prendas`}</span>
      </div>

      {pending && (
        <Link to="/prenda/nueva" className="notice pending-notice pending-notice--link">
          <span>Tienes una prenda a medias.</span>
          <strong>Continuar</strong>
        </Link>
      )}

      {garments !== undefined && total === 0 ? (
        <EmptyState
          icon={<HangerIcon size={40} />}
          title="Agrega tu primera prenda"
          text="Saca una foto, el fondo se quita solo y luego la etiquetas por clima, ocasión y estilo."
        >
          <Link to="/prenda/nueva" className="btn btn--primary">
            Agregar prenda
          </Link>
        </EmptyState>
      ) : (
        <>
          <label className="search-field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar prenda, marca o color"
              aria-label="Buscar en el armario"
            />
          </label>

          <div style={{ marginTop: 12 }}>
            <ChipGroup
              legend="Categoría"
              hideLegend
              scroll
              options={CATEGORY_OPTIONS}
              value={filters.category}
              onChange={(category) => setFilters({ ...filters, category: category as Category | 'all' })}
            />
          </div>

          <div className="closet-toolbar">
            <button type="button" className="chip-toggle" aria-pressed={activeCount > 0} onClick={() => setSheetOpen(true)}>
              Filtros{activeCount > 0 ? ` · ${activeCount}` : ''}
            </button>
            {activeChips(filters).map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="active-filter"
                aria-label={`Quitar filtro ${chip.label}`}
                onClick={() => setFilters(chip.remove(filters))}
              >
                {chip.label} ✕
              </button>
            ))}
          </div>

          {visible.length === 0 && garments !== undefined ? (
            <p className="page-subtitle" style={{ marginTop: 24, textAlign: 'center' }}>
              Ninguna prenda coincide con la búsqueda o los filtros.
            </p>
          ) : (
            <div className="garment-grid">
              {visible.map((g) => (
                <GarmentCard key={g.id} garment={g} usage={usageLabel(usageOf(usage, g.id), today)} />
              ))}
            </div>
          )}
        </>
      )}

      {total > 0 && (
        <Link to="/prenda/nueva" className="fab" aria-label="Agregar prenda">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      )}

      {sheetOpen && (
        <FilterSheet
          initial={filters}
          countFor={countFor}
          onClose={closeSheet}
          onApply={(f) => {
            setFilters(f);
            setSheetOpen(false);
          }}
        />
      )}
    </>
  );
}
