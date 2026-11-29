import { useState } from 'react';
import { Link } from 'react-router';
import { listOutfits, setFavorite } from '../../data/repositories/outfits';
import { useLiveQuery } from '../../data/useLiveQuery';
import { EmptyState } from '../../ui/EmptyState';
import { GridIcon, HeartIcon } from '../../ui/icons';
import { CollageCanvas } from '../collage/CollageCanvas';
import { useGarments } from '../collage/useGarmentLookup';

let rememberedTab: 'all' | 'fav' = 'all';

export function OutfitsPage() {
  const outfits = useLiveQuery(listOutfits, []);
  const { lookup } = useGarments();
  const [tab, setTabState] = useState(rememberedTab);
  const setTab = (t: 'all' | 'fav') => {
    rememberedTab = t;
    setTabState(t);
  };

  const visible = (outfits ?? []).filter((o) => tab === 'all' || o.isFavorite);
  const favCount = (outfits ?? []).filter((o) => o.isFavorite).length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h1 className="page-title">Outfits</h1>
        {outfits && outfits.length > 0 && (
          <span className="page-subtitle">{outfits.length === 1 ? '1 outfit' : `${outfits.length} outfits`}</span>
        )}
      </div>

      {outfits !== undefined && outfits.length === 0 ? (
        <EmptyState
          icon={<GridIcon size={40} />}
          title="Todavía no hay outfits"
          text="Arma un collage con tus prendas: arrástralas, cámbiales el tamaño y guárdalo para repetirlo cuando quieras."
        >
          <Link to="/outfit/nuevo" className="btn btn--primary">
            Crear outfit
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="chip-group__list" style={{ marginTop: 14 }} role="group" aria-label="Mostrar">
            <button type="button" className="chip-toggle" aria-pressed={tab === 'all'} onClick={() => setTab('all')}>
              Todos
            </button>
            <button type="button" className="chip-toggle" aria-pressed={tab === 'fav'} onClick={() => setTab('fav')}>
              Favoritos · {favCount}
            </button>
          </div>

          {tab === 'fav' && visible.length === 0 && (
            <p className="page-subtitle" style={{ marginTop: 24, textAlign: 'center' }}>
              Marca un outfit con el corazón para verlo aquí.
            </p>
          )}

          <div className="outfit-grid">
            {visible.map((o) => (
              <article key={o.id} className="outfit-card">
                <Link to={`/outfit/${o.id}`} className="outfit-card__link">
                  <CollageCanvas items={o.items} garments={lookup} className="collage--thumb" label={`Collage de ${o.name}`} />
                  <span className="outfit-card__name">{o.name}</span>
                </Link>
                <button
                  type="button"
                  className="outfit-card__fav"
                  aria-label={o.isFavorite ? `Quitar ${o.name} de favoritos` : `Marcar ${o.name} como favorito`}
                  aria-pressed={o.isFavorite === 1}
                  onClick={() => setFavorite(o.id, !o.isFavorite)}
                >
                  <HeartIcon size={18} filled={o.isFavorite === 1} />
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {outfits !== undefined && outfits.length > 0 && (
        <Link to="/outfit/nuevo" className="fab" aria-label="Crear outfit">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      )}
    </>
  );
}
