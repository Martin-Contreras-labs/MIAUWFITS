import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { OCCASIONS, labelOf } from '../../domain/models/tags';
import { formatISODate, localISODate, relativeDay } from '../../domain/usage';
import { deleteOutfit, getOutfit, setFavorite } from '../../data/repositories/outfits';
import { listWearLogs, logOutfitWorn, undoWearLog } from '../../data/repositories/wear';
import { useLiveQuery } from '../../data/useLiveQuery';
import { BackIcon, HeartIcon } from '../../ui/icons';
import { useStoredImageUrl } from '../../ui/useBlobUrl';
import { CollageCanvas } from '../collage/CollageCanvas';
import { useGarments } from '../collage/useGarmentLookup';

function PieceRow({ id, name, imageId }: { id: number; name: string; imageId: number }) {
  const url = useStoredImageUrl(imageId);
  return (
    <Link to={`/prenda/${id}`} className="piece-row">
      <span className="piece-row__img">{url && <img src={url} alt="" />}</span>
      <span>{name}</span>
    </Link>
  );
}

export function OutfitDetailPage() {
  const { id } = useParams();
  const outfitId = Number(id);
  const navigate = useNavigate();
  const outfit = useLiveQuery(() => getOutfit(outfitId).then((o) => o ?? null), [outfitId]);
  const logs = useLiveQuery(listWearLogs, []);
  const { garments, lookup } = useGarments();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (outfit === undefined) return <div className="sub-page" aria-busy="true" />;
  if (outfit === null) {
    return (
      <div className="sub-page">
        <div className="sub-page__body" style={{ paddingTop: 40 }}>
          <p>Este outfit no existe.</p>
          <Link to="/outfits" className="btn btn--secondary">
            Volver a outfits
          </Link>
        </div>
      </div>
    );
  }

  const today = localISODate();
  const myLogs = (logs ?? []).filter((l) => l.outfitId === outfit.id).sort((a, b) => b.date.localeCompare(a.date));
  const todayLog = myLogs.find((l) => l.date === today);
  const pieces = [...outfit.items]
    .sort((a, b) => b.z - a.z)
    .map((i) => garments?.find((g) => g.id === i.garmentId))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <div className="sub-page">
      <header className="sub-page__header">
        <Link to="/outfits" className="icon-button icon-button--plain" aria-label="Volver a outfits">
          <BackIcon size={22} />
        </Link>
        <h1 className="sub-page__title">{outfit.name}</h1>
        <button
          type="button"
          className="icon-button"
          aria-label={outfit.isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
          aria-pressed={outfit.isFavorite === 1}
          onClick={() => setFavorite(outfit.id, !outfit.isFavorite)}
          style={{ marginRight: 8 }}
        >
          <HeartIcon filled={outfit.isFavorite === 1} />
        </button>
      </header>

      <div className="sub-page__body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <CollageCanvas items={outfit.items} garments={lookup} label={`Collage de ${outfit.name}`} />

        {todayLog ? (
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <strong>✓ Lo usaste hoy</strong>
            <button type="button" className="link-button" onClick={() => undoWearLog(todayLog.id)}>
              Deshacer
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => logOutfitWorn(outfit.id, outfit.items.map((i) => i.garmentId))}
          >
            Lo usé hoy
          </button>
        )}

        <dl className="detail-list">
          {outfit.occasion && (
            <>
              <dt>Ocasión</dt>
              <dd>
                <span className="chip">{labelOf(OCCASIONS, outfit.occasion)}</span>
              </dd>
            </>
          )}
          <dt>Uso</dt>
          <dd>
            {myLogs.length === 0
              ? 'Aún no lo has usado'
              : `${myLogs.length === 1 ? '1 vez' : `${myLogs.length} veces`} · última ${relativeDay(myLogs[0].date, today)}`}
          </dd>
          {myLogs.length > 0 && (
            <>
              <dt>Fechas</dt>
              <dd style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                {myLogs
                  .slice(0, 6)
                  .map((l) => formatISODate(l.date))
                  .join(' · ')}
              </dd>
            </>
          )}
        </dl>

        <section>
          <h2 className="section__title">Prendas ({pieces.length})</h2>
          <div className="piece-list">
            {pieces.map((g) => (
              <PieceRow key={g.id} id={g.id} name={g.archived ? `${g.name} (archivada)` : g.name} imageId={g.thumbId} />
            ))}
          </div>
        </section>

        <Link to={`/outfit/${outfit.id}/editar`} className="btn btn--secondary btn--block">
          Editar collage
        </Link>

        {confirmDelete ? (
          <div className="card" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>¿Eliminar "{outfit.name}"? Las prendas no se borran y su historial de uso se mantiene.</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={async () => {
                  await deleteOutfit(outfit.id);
                  navigate('/outfits', { replace: true });
                }}
              >
                Eliminar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="link-button" style={{ color: 'var(--color-danger)' }} onClick={() => setConfirmDelete(true)}>
            Eliminar outfit
          </button>
        )}
      </div>
    </div>
  );
}
