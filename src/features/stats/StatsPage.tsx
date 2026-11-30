import { useMemo } from 'react';
import { Link } from 'react-router';
import { getStats, type GarmentUse, type Share } from '../../domain/stats';
import { localISODate } from '../../domain/usage';
import { listGarments } from '../../data/repositories/garments';
import { listWearLogs } from '../../data/repositories/wear';
import { useLiveQuery } from '../../data/useLiveQuery';
import { EmptyState } from '../../ui/EmptyState';
import { ChartIcon } from '../../ui/icons';
import { useStoredImageUrl } from '../../ui/useBlobUrl';

function GarmentRow({ id, name, thumbId, detail }: { id: number; name: string; thumbId: number; detail: string }) {
  const url = useStoredImageUrl(thumbId);
  return (
    <Link to={`/prenda/${id}`} className="piece-row">
      <span className="piece-row__img">{url && <img src={url} alt="" />}</span>
      <span className="stat-row__text">
        <span>{name}</span>
        <span className="stat-row__detail">{detail}</span>
      </span>
    </Link>
  );
}

const usesText = (n: number) => (n === 1 ? '1 vez' : `${n} veces`);
function lastText(u: GarmentUse): string {
  if (u.daysSince === null) return 'Nunca usada';
  if (u.daysSince === 0) return `${usesText(u.count)} · hoy`;
  if (u.daysSince === 1) return `${usesText(u.count)} · ayer`;
  return `${usesText(u.count)} · hace ${u.daysSince} días`;
}

function Bars<T extends string>({ items, label }: { items: Share<T>[]; label: string }) {
  return (
    <ul className="stat-bars" aria-label={label}>
      {items.map((it) => (
        <li key={it.id}>
          <span className="stat-bars__label">{it.label}</span>
          <span className="stat-bars__track" aria-hidden="true">
            <span className="stat-bars__fill" style={{ width: `${Math.max(it.pct, 4)}%` }} />
          </span>
          <span className="stat-bars__value">
            {it.count} · {it.pct} %
          </span>
        </li>
      ))}
    </ul>
  );
}

export function StatsPage() {
  const garments = useLiveQuery(listGarments, []);
  const logs = useLiveQuery(listWearLogs, []);
  const today = localISODate();
  const stats = useMemo(() => (garments && logs ? getStats(garments, logs, today) : null), [garments, logs, today]);

  const header = (
    <>
      <h1 className="page-title">Estadísticas</h1>
      <p className="page-subtitle">Cómo usas tu ropa</p>
    </>
  );

  if (!stats) return header;
  if (stats.activeCount === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={<ChartIcon size={40} />}
          title="Sin datos todavía"
          text="Agrega prendas y marca lo que usas: aquí verás las más y menos usadas y los colores de tu armario."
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

      <div className="stat-tiles">
        <div className="stat-tile">
          <strong>{stats.activeCount}</strong>
          <span>prendas</span>
        </div>
        <div className="stat-tile">
          <strong>{stats.daysLogged}</strong>
          <span>{stats.daysLogged === 1 ? 'día registrado' : 'días registrados'}</span>
        </div>
        <div className="stat-tile">
          <strong>{stats.neverUsed}</strong>
          <span>sin usar</span>
        </div>
      </div>

      {stats.mostUsed.length > 0 && (
        <section className="section">
          <h2 className="section__title">Más usadas</h2>
          <div className="piece-list">
            {stats.mostUsed.map((u) => (
              <GarmentRow key={u.garment.id} id={u.garment.id} name={u.garment.name} thumbId={u.garment.thumbId} detail={lastText(u)} />
            ))}
          </div>
        </section>
      )}

      {stats.leastUsed.length > 0 && (
        <section className="section">
          <h2 className="section__title">Menos usadas</h2>
          <div className="piece-list">
            {stats.leastUsed.map((u) => (
              <GarmentRow key={u.garment.id} id={u.garment.id} name={u.garment.name} thumbId={u.garment.thumbId} detail={lastText(u)} />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <h2 className="section__title">Colores del armario</h2>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Bars items={stats.families} label="Familias de color" />
          <ul className="stat-colors" aria-label="Colores principales">
            {stats.colors.map((c) => (
              <li key={c.name}>
                <span className="swatch" style={{ background: c.hex }} aria-hidden="true" />
                {c.name} <span className="stat-row__detail">· {c.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">Por categoría</h2>
        <div className="card">
          <Bars items={stats.categories} label="Prendas por categoría" />
        </div>
      </section>

    </>
  );
}
