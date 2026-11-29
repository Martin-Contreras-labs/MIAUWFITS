import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { colorName } from '../../domain/colors';
import { formatPrice } from '../../domain/models/garment';
import {
  CATEGORIES,
  CLIMATES,
  COLOR_FAMILIES,
  FORMALITY_LABELS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STYLES,
  WARMTH_LABELS,
  labelOf,
} from '../../domain/models/tags';
import { archiveGarment, getGarment } from '../../data/repositories/garments';
import { listOutfits } from '../../data/repositories/outfits';
import { listWearLogs } from '../../data/repositories/wear';
import { formatISODate, localISODate, relativeDay, usageByGarment, usageOf } from '../../domain/usage';
import { useLiveQuery } from '../../data/useLiveQuery';
import { BackIcon } from '../../ui/icons';
import { useStoredImageUrl } from '../../ui/useBlobUrl';

function Chips({ labels }: { labels: string[] }) {
  if (labels.length === 0) return <span className="page-subtitle">—</span>;
  return (
    <>
      {labels.map((l) => (
        <span key={l} className="chip">
          {l}
        </span>
      ))}
    </>
  );
}

export function GarmentDetailPage() {
  const { id } = useParams();
  const garmentId = Number(id);
  const navigate = useNavigate();
  const garment = useLiveQuery(() => getGarment(garmentId).then((g) => g ?? null), [garmentId]);
  const imageUrl = useStoredImageUrl(garment?.imageId);
  const [confirming, setConfirming] = useState(false);
  const logs = useLiveQuery(listWearLogs, []);
  const outfits = useLiveQuery(listOutfits, []);

  if (garment === undefined) return <div className="sub-page" aria-busy="true" />;

  if (garment === null || garment.archived) {
    return (
      <div className="sub-page">
        <div className="sub-page__body" style={{ paddingTop: 40 }}>
          <p>Esta prenda no existe o fue archivada.</p>
          <Link to="/armario" className="btn btn--secondary">
            Volver al armario
          </Link>
        </div>
      </div>
    );
  }

  const today = localISODate();
  const usage = usageOf(usageByGarment(logs ?? []), garment.id);
  const usageText =
    usage.count === 0
      ? 'Aún no la has usado'
      : `${usage.count === 1 ? '1 vez' : `${usage.count} veces`} · última ${relativeDay(usage.lastDate!, today)}`;
  const inOutfits = (outfits ?? []).filter((o) => o.items.some((i) => i.garmentId === garment.id));

  const archive = async () => {
    await archiveGarment(garment.id);
    navigate('/armario', { replace: true });
  };

  return (
    <div className="sub-page">
      <header className="sub-page__header">
        <Link to="/armario" className="icon-button icon-button--plain" aria-label="Volver al armario">
          <BackIcon size={22} />
        </Link>
        <h1 className="sub-page__title">{garment.name}</h1>
        <Link to={`/prenda/${garment.id}/editar`} className="btn btn--secondary" style={{ minHeight: 40, padding: '0 16px', marginRight: 8 }}>
          Editar
        </Link>
      </header>

      <div className="sub-page__body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="garment-preview checker">{imageUrl && <img src={imageUrl} alt={garment.name} />}</div>

        <dl className="detail-list">
          <dt>Categoría</dt>
          <dd>{labelOf(CATEGORIES, garment.category)}</dd>
          <dt>Colores</dt>
          <dd>
            <span className="swatch" style={{ background: garment.primaryColor }} /> {colorName(garment.primaryColor)}
            {garment.secondaryColor && (
              <>
                <span className="swatch" style={{ background: garment.secondaryColor, marginLeft: 8 }} /> {colorName(garment.secondaryColor)}
              </>
            )}
            <span className="chip">{labelOf(COLOR_FAMILIES, garment.colorFamily)}</span>
          </dd>
          <dt>Clima</dt>
          <dd>
            <Chips labels={[...garment.climates.map((c) => labelOf(CLIMATES, c)), ...(garment.rainProof ? ['Sirve para lluvia'] : [])]} />
          </dd>
          <dt>Ocasión</dt>
          <dd>
            <Chips labels={garment.occasions.map((o) => labelOf(OCCASIONS, o))} />
          </dd>
          <dt>Estilo</dt>
          <dd>
            <Chips labels={garment.styles.map((s) => labelOf(STYLES, s))} />
          </dd>
          <dt>Temporada</dt>
          <dd>
            <Chips labels={garment.seasons.map((s) => labelOf(SEASONS, s))} />
          </dd>
          <dt>Formalidad</dt>
          <dd>{FORMALITY_LABELS[garment.formality - 1]}</dd>
          <dt>Abrigo</dt>
          <dd>{WARMTH_LABELS[garment.warmth - 1]}</dd>
          <dt>Diseño</dt>
          <dd>{labelOf(PATTERNS, garment.pattern)}</dd>
          {garment.size && (
            <>
              <dt>Talla</dt>
              <dd>{garment.size}</dd>
            </>
          )}
          {garment.brand && (
            <>
              <dt>Marca</dt>
              <dd>{garment.brand}</dd>
            </>
          )}
          {garment.price !== undefined && (
            <>
              <dt>Precio</dt>
              <dd>{formatPrice(garment.price)}</dd>
            </>
          )}
          <dt>Uso</dt>
          <dd>{usageText}</dd>
          {usage.count > 0 && (
            <>
              <dt>Fechas</dt>
              <dd style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{usage.dates.slice(0, 8).map(formatISODate).join(' · ')}</dd>
            </>
          )}
          {inOutfits.length > 0 && (
            <>
              <dt>Outfits</dt>
              <dd>
                {inOutfits.map((o) => (
                  <Link key={o.id} to={`/outfit/${o.id}`} className="chip" style={{ textDecoration: 'none' }}>
                    {o.name}
                  </Link>
                ))}
              </dd>
            </>
          )}
        </dl>

        {confirming ? (
          <div className="card" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>¿Archivar "{garment.name}"? Dejará de aparecer en el armario y en las sugerencias.</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn--primary" onClick={archive}>
                Archivar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="link-button" style={{ color: 'var(--color-danger)' }} onClick={() => setConfirming(true)}>
            Archivar prenda
          </button>
        )}
      </div>
    </div>
  );
}
