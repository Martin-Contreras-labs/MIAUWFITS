import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { validateDraft, type DraftErrors, type Garment, type GarmentDraft } from '../../domain/models/garment';
import { prepareUserCutout, type PreparedImages } from '../../data/imaging/garmentImages';
import { getGarment, updateGarment } from '../../data/repositories/garments';
import { BackIcon, ShareIcon } from '../../ui/icons';
import { useBlobUrl, useStoredImageUrl } from '../../ui/useBlobUrl';
import { GarmentForm } from './GarmentForm';

function toDraft(g: Garment): GarmentDraft {
  const { id: _id, imageId: _i, thumbId: _t, originalId: _o, createdAt: _c, updatedAt: _u, archived: _a, ...draft } = g;
  return draft;
}

export function EditGarmentPage() {
  const { id } = useParams();
  const garmentId = Number(id);
  const navigate = useNavigate();
  const [garment, setGarment] = useState<Garment | null>();
  const [draft, setDraft] = useState<GarmentDraft>();
  const [errors, setErrors] = useState<DraftErrors>({});
  const [newImages, setNewImages] = useState<PreparedImages>();
  const [busy, setBusy] = useState<string>();

  useEffect(() => {
    getGarment(garmentId).then((g) => {
      setGarment(g ?? null);
      if (g) setDraft(toDraft(g));
    });
  }, [garmentId]);

  const storedUrl = useStoredImageUrl(newImages ? undefined : garment?.imageId);
  const newUrl = useBlobUrl(newImages?.display.blob);
  const imageUrl = newUrl ?? storedUrl;

  if (garment === undefined || (garment && !draft)) return <div className="sub-page" aria-busy="true" />;
  if (garment === null || !draft) {
    return (
      <div className="sub-page">
        <div className="sub-page__body" style={{ paddingTop: 40 }}>
          <p>Esta prenda no existe.</p>
          <Link to="/armario" className="btn btn--secondary">
            Volver al armario
          </Link>
        </div>
      </div>
    );
  }

  const onNewCutout = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('Procesando tu imagen…');
    try {
      const images = await prepareUserCutout(file);
      setNewImages(images);
      setDraft({ ...draft, primaryColor: images.colors.primary, secondaryColor: images.colors.secondary, colorFamily: images.colors.family });
    } finally {
      setBusy(undefined);
    }
  };

  const save = async () => {
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy('Guardando…');
    await updateGarment(garment.id, draft, newImages);
    navigate(`/prenda/${garment.id}`, { replace: true });
  };

  return (
    <div className="sub-page">
      <header className="sub-page__header">
        <Link to={`/prenda/${garment.id}`} className="icon-button icon-button--plain" aria-label="Cancelar edición">
          <BackIcon size={22} />
        </Link>
        <h1 className="sub-page__title">Editar prenda</h1>
      </header>

      <div className="sub-page__body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="garment-preview checker" style={{ height: 220 }}>
          {imageUrl && <img src={imageUrl} alt={draft.name} />}
        </div>
        <label className="btn btn--secondary btn--block" style={{ cursor: 'pointer' }}>
          <ShareIcon size={18} />
          Reemplazar por una imagen recortada
          <input type="file" accept="image/png,image/webp" onChange={onNewCutout} className="visually-hidden" />
        </label>

        <GarmentForm draft={draft} errors={errors} onChange={setDraft} />

        <div className="sticky-actions">
          <button type="button" className="btn btn--primary btn--block" onClick={save} disabled={Boolean(busy)}>
            {busy ?? 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}
