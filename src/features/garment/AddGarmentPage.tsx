import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { colorName } from '../../domain/colors';
import { emptyDraft, validateDraft, type DraftErrors, type GarmentDraft } from '../../domain/models/garment';
import { createGarment } from '../../data/repositories/garments';
import {
  clearPendingGarment,
  loadPendingGarment,
  pendingKey,
  savePendingGarment,
  type PendingGarment,
} from '../../data/repositories/garmentDraft';
import type { EncodedImage } from '../../data/imaging/image';
import {
  prepareAutoCutout,
  prepareOriginal,
  prepareUserCutout,
  prepareWithoutCutout,
  type PreparedImages,
} from '../../data/imaging/garmentImages';
import { requestPersistentStorage } from '../../pwa/install';
import { BackIcon, PlusSquareIcon, ShareIcon } from '../../ui/icons';
import { useBlobUrl } from '../../ui/useBlobUrl';
import { GarmentForm } from './GarmentForm';

type Step =
  | { name: 'photo' }
  | { name: 'working'; message: string; progress?: number; original?: EncodedImage }
  | { name: 'review'; images: PreparedImages; original: EncodedImage }
  | { name: 'failed'; original: EncodedImage; message: string }
  | { name: 'details'; images: PreparedImages };

const STEP_INDEX: Record<Step['name'], number> = { photo: 0, working: 1, review: 1, failed: 1, details: 2 };

function draftFrom(images: PreparedImages): GarmentDraft {
  return {
    ...emptyDraft('top'),
    primaryColor: images.colors.primary,
    secondaryColor: images.colors.secondary,
    colorFamily: images.colors.family,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Algo salió mal.';
}

/** Paso guardado → paso de la pantalla. */
function stepFromPending(p: PendingGarment): Step {
  if (p.step === 'review') return { name: 'review', images: p.images, original: p.original };
  if (p.step === 'failed') return { name: 'failed', original: p.original, message: p.message };
  return { name: 'details', images: p.images };
}

export function AddGarmentPage() {
  const navigate = useNavigate();
  const [step, setStepState] = useState<Step>({ name: 'photo' });
  const [draft, setDraft] = useState<GarmentDraft>(emptyDraft());
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [inlineError, setInlineError] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  // La clave se fija al abrir: si el recorte termina con la pantalla cerrada, se guarda igual en la cuenta correcta.
  const key = useRef(pendingKey()).current;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  /**
   * Cambia de paso y lo guarda en el teléfono. Se llama también cuando la pantalla ya se cerró
   * (por ejemplo, si el recorte termina después de que Gaby tocó el menú): así nada se pierde.
   */
  const setStep = (next: Step, nextDraft?: GarmentDraft) => {
    setStepState(next);
    if (next.name === 'review') void savePendingGarment({ step: 'review', images: next.images, original: next.original }, key);
    else if (next.name === 'failed') void savePendingGarment({ step: 'failed', original: next.original, message: next.message }, key);
    else if (next.name === 'details')
      void savePendingGarment({ step: 'details', images: next.images, draft: nextDraft ?? draftRef.current }, key);
  };

  // Retoma la prenda a medias, si hay.
  useEffect(() => {
    let cancelled = false;
    loadPendingGarment()
      .then((pending) => {
        if (cancelled || !pending) return;
        if (pending.step === 'details') setDraft(pending.draft);
        setStepState(stepFromPending(pending));
        setRestored(true);
      })
      .catch((error) => console.error('[MIAUWFITS] no se pudo leer la prenda a medias', error))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Guarda lo que se va escribiendo en el formulario (medio segundo después de dejar de escribir).
  useEffect(() => {
    if (step.name !== 'details') return;
    const images = step.images;
    const t = setTimeout(() => void savePendingGarment({ step: 'details', images, draft }, key), 500);
    return () => clearTimeout(t);
  }, [draft, step, key]);

  const startOver = async () => {
    await clearPendingGarment();
    setRestored(false);
    setDraft(emptyDraft());
    setErrors({});
    setStepState({ name: 'photo' });
  };

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setInlineError(undefined);
    setRestored(false);
    void clearPendingGarment();
    setStep({ name: 'working', message: 'Preparando la foto…' });
    let original: EncodedImage;
    try {
      original = await prepareOriginal(file);
    } catch (error) {
      setStepState({ name: 'photo' });
      setInlineError(errorMessage(error));
      return;
    }
    setStep({ name: 'working', message: 'Quitando el fondo…', original });
    try {
      const images = await prepareAutoCutout(original, (progress) =>
        setStep({ name: 'working', message: 'Quitando el fondo…', progress, original }),
      );
      setStep({ name: 'review', images, original });
    } catch (error) {
      console.error('[MIAUWFITS] recorte automático', error);
      setStep({
        name: 'failed',
        original,
        message: 'No se pudo quitar el fondo automáticamente. Puedes subir tu propia imagen recortada o usar la foto tal cual.',
      });
    }
  };

  const onUserCutout = async (e: ChangeEvent<HTMLInputElement>, original?: EncodedImage) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStep({ name: 'working', message: 'Procesando tu imagen…', original });
    try {
      const images = await prepareUserCutout(file, original);
      setStep({ name: 'review', images, original: original ?? images.display });
    } catch (error) {
      if (original) setStep({ name: 'failed', original, message: errorMessage(error) });
      else setStepState({ name: 'photo' });
    }
  };

  const applyWithoutCutout = async (original: EncodedImage) => {
    setStep({ name: 'working', message: 'Procesando la foto…', original });
    try {
      const images = await prepareWithoutCutout(original);
      setStep({ name: 'review', images, original });
    } catch (error) {
      setStep({ name: 'failed', original, message: errorMessage(error) });
    }
  };

  const accept = (images: PreparedImages) => {
    const fresh = draftFrom(images);
    setDraft(fresh);
    setErrors({});
    setStep({ name: 'details', images }, fresh);
  };

  const save = async () => {
    if (step.name !== 'details') return;
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.querySelector('[aria-invalid="true"], .field-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaving(true);
    try {
      await createGarment(draft, step.images);
      await clearPendingGarment();
      void requestPersistentStorage();
      navigate('/armario', { replace: true });
    } catch (error) {
      setSaving(false);
      setErrors({ name: `No se pudo guardar: ${errorMessage(error)}` });
    }
  };

  return (
    <div className="sub-page">
      <header className="sub-page__header">
        <Link to="/armario" className="icon-button icon-button--plain" aria-label="Volver al armario">
          <BackIcon size={22} />
        </Link>
        <h1 className="sub-page__title">Nueva prenda</h1>
        <span className="page-subtitle" style={{ paddingRight: 8 }}>
          Paso {STEP_INDEX[step.name] + 1} de 3
        </span>
      </header>
      <div className="progress-steps" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={i <= STEP_INDEX[step.name] ? 'done' : ''} />
        ))}
      </div>

      <div className="sub-page__body" style={{ marginTop: 14 }}>
        {!loaded && <div className="garment-preview checker" aria-busy="true" />}

        {restored && step.name !== 'photo' && (
          <div className="notice pending-notice" role="status">
            <span>Retomamos la prenda que estabas agregando.</span>
            <button type="button" className="link-button" onClick={startOver}>
              Empezar de nuevo
            </button>
          </div>
        )}

        {loaded && step.name === 'photo' && <PhotoStep onPhoto={onPhoto} onUserCutout={(e) => onUserCutout(e)} error={inlineError} />}

        {step.name === 'working' && <WorkingStep message={step.message} progress={step.progress} />}

        {step.name === 'review' && (
          <ReviewStep
            images={step.images}
            onAccept={() => accept(step.images)}
            onUserCutout={(e) => onUserCutout(e, step.original)}
            onRetake={startOver}
          />
        )}

        {step.name === 'failed' && (
          <FailedStep
            message={step.message}
            original={step.original}
            onUserCutout={(e) => onUserCutout(e, step.original)}
            onWithout={() => applyWithoutCutout(step.original)}
            onRetake={startOver}
          />
        )}

        {step.name === 'details' && (
          <>
            <GarmentForm draft={draft} errors={errors} onChange={setDraft} />
            <div className="sticky-actions">
              <button type="button" className="btn btn--primary btn--block" onClick={save} disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar prenda'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function FileButton({
  label,
  accept,
  capture,
  onChange,
  variant,
  icon,
}: {
  label: string;
  accept: string;
  capture?: 'environment';
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  variant: 'primary' | 'secondary';
  icon?: ReactNode;
}) {
  return (
    <label className={`btn btn--${variant} btn--block`} style={{ cursor: 'pointer' }}>
      {icon}
      {label}
      <input type="file" accept={accept} capture={capture} onChange={onChange} className="visually-hidden" />
    </label>
  );
}

function PhotoStep({
  onPhoto,
  onUserCutout,
  error,
}: {
  onPhoto: (e: ChangeEvent<HTMLInputElement>) => void;
  onUserCutout: (e: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="garment-preview checker" style={{ height: 260 }}>
        <PlusSquareIcon size={56} style={{ color: 'var(--color-text-muted)' }} />
      </div>
      <p style={{ margin: '4px 0', fontSize: 14 }}>
        Saca una foto de la prenda sobre un fondo liso y con buena luz. El fondo se quita automáticamente en tu teléfono.
      </p>
      {error && <p className="notice notice--error">{error}</p>}
      <FileButton label="Tomar foto" accept="image/*" capture="environment" onChange={onPhoto} variant="primary" />
      <FileButton label="Elegir de la galería" accept="image/*" onChange={onPhoto} variant="secondary" />
      <FileButton
        label="Subir imagen ya recortada"
        accept="image/png,image/webp"
        onChange={onUserCutout}
        variant="secondary"
        icon={<ShareIcon size={18} />}
      />
    </div>
  );
}

function WorkingStep({ message, progress }: { message: string; progress?: number }) {
  return (
    <div className="garment-preview checker" role="status" aria-live="polite" style={{ flexDirection: 'column', gap: 14 }}>
      <div className="spinner" aria-hidden="true" />
      <strong>{message}</strong>
      {progress !== undefined && progress < 1 && (
        <span className="page-subtitle">Descargando el recortador: {Math.round(progress * 100)} %</span>
      )}
      <span className="page-subtitle" style={{ maxWidth: 260, textAlign: 'center' }}>
        La primera vez puede tardar un poco más.
      </span>
    </div>
  );
}

function ColorsSummary({ images }: { images: PreparedImages }) {
  const { primary, secondary } = images.colors;
  return (
    <section className="card" aria-label="Colores detectados">
      <h2 style={{ fontSize: 14, fontFamily: 'var(--font-body)', fontWeight: 600, marginBottom: 10 }}>Colores detectados</h2>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="swatch" style={{ background: primary }} /> Principal · {colorName(primary)}
        </span>
        {secondary && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="swatch" style={{ background: secondary }} /> Secundario · {colorName(secondary)}
          </span>
        )}
      </div>
    </section>
  );
}

function ReviewStep({
  images,
  onAccept,
  onUserCutout,
  onRetake,
}: {
  images: PreparedImages;
  onAccept: () => void;
  onUserCutout: (e: ChangeEvent<HTMLInputElement>) => void;
  onRetake: () => void;
}) {
  const url = useBlobUrl(images.display.blob);
  const badge =
    images.kind === 'CUTOUT' ? 'Fondo quitado automáticamente' : images.kind === 'USER_CUTOUT' ? 'Tu imagen recortada' : 'Foto sin recortar';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="garment-preview checker">
        {url && <img src={url} alt="Vista previa de la prenda" />}
        <span className="garment-preview__badge">{badge}</span>
      </div>
      {images.kind === 'USER_CUTOUT' && !images.transparent && (
        <p className="notice">Esta imagen parece tener fondo. Se guardará igual, pero se verá mejor una con fondo transparente.</p>
      )}
      <p style={{ margin: '2px 0', fontSize: 14 }}>¿Te gusta cómo quedó?</p>
      <button type="button" className="btn btn--primary btn--block" onClick={onAccept}>
        Me gusta, continuar
      </button>
      <FileButton
        label="Subir mi imagen ya recortada"
        accept="image/png,image/webp"
        onChange={onUserCutout}
        variant="secondary"
        icon={<ShareIcon size={18} />}
      />
      <span className="page-subtitle" style={{ textAlign: 'center', fontSize: 12 }}>
        PNG con fondo transparente, desde Fotos o Archivos
      </span>
      <ColorsSummary images={images} />
      <button type="button" className="link-button" onClick={onRetake}>
        Tomar otra foto
      </button>
    </div>
  );
}

function FailedStep({
  message,
  original,
  onUserCutout,
  onWithout,
  onRetake,
}: {
  message: string;
  original: EncodedImage;
  onUserCutout: (e: ChangeEvent<HTMLInputElement>) => void;
  onWithout: () => void;
  onRetake: () => void;
}) {
  const url = useBlobUrl(original.blob);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="garment-preview">{url && <img src={url} alt="Foto original" />}</div>
      <p className="notice notice--error" role="alert">
        {message}
      </p>
      <FileButton
        label="Subir mi imagen ya recortada"
        accept="image/png,image/webp"
        onChange={onUserCutout}
        variant="primary"
        icon={<ShareIcon size={18} />}
      />
      <button type="button" className="btn btn--secondary btn--block" onClick={onWithout}>
        Usar la foto sin recortar
      </button>
      <button type="button" className="link-button" onClick={onRetake}>
        Tomar otra foto
      </button>
    </div>
  );
}
