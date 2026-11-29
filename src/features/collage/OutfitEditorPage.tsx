import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { addItem, moveLayer, removeItem, updateItem } from '../../domain/collage';
import { validateOutfit, type OutfitItem } from '../../domain/models/outfit';
import { CATEGORIES, OCCASIONS, type Category, type Occasion } from '../../domain/models/tags';
import { createOutfit, getOutfit, updateOutfit } from '../../data/repositories/outfits';
import { BackIcon } from '../../ui/icons';
import { useStoredImageUrl } from '../../ui/useBlobUrl';
import type { Garment } from '../../domain/models/garment';
import { CollageCanvas } from './CollageCanvas';
import { useGarments } from './useGarmentLookup';

function TrayItem({ garment, inCollage, onAdd }: { garment: Garment; inCollage: boolean; onAdd: () => void }) {
  const url = useStoredImageUrl(garment.thumbId);
  return (
    <button
      type="button"
      className={`tray__item${inCollage ? ' tray__item--used' : ''}`}
      onClick={onAdd}
      aria-label={`${inCollage ? 'Seleccionar' : 'Agregar'} ${garment.name}`}
    >
      {url && <img src={url} alt="" />}
      {inCollage && (
        <span className="tray__check" aria-hidden="true">
          ✓
        </span>
      )}
    </button>
  );
}

export function OutfitEditorPage() {
  const { id } = useParams();
  const editingId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { garments, lookup } = useGarments();

  const [name, setName] = useState('');
  const [items, setItems] = useState<OutfitItem[]>([]);
  const [occasion, setOccasion] = useState<Occasion | undefined>();
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<Category>('top');
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(editingId === null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingId === null) return;
    getOutfit(editingId).then((o) => {
      if (o) {
        setName(o.name);
        setItems(o.items);
        setOccasion(o.occasion);
      }
      setLoaded(true);
    });
  }, [editingId]);

  const available = useMemo(() => (garments ?? []).filter((g) => !g.archived), [garments]);
  const tabs = useMemo(() => CATEGORIES.filter((c) => available.some((g) => g.category === c.id)), [available]);
  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id;
  const trayGarments = available.filter((g) => g.category === activeTab);

  const addOrSelect = (garment: Garment) => {
    const existing = items.findIndex((i) => i.garmentId === garment.id);
    if (existing >= 0) {
      setSelected(existing);
      return;
    }
    const next = addItem(items, garment.id, garment.category);
    setItems(next);
    setSelected(next.length - 1);
    setError(null);
  };

  const change = (fn: (items: OutfitItem[]) => OutfitItem[]) => setItems((prev) => fn(prev));

  const save = async () => {
    const draft = { name: name.trim() || 'Outfit sin nombre', items, occasion };
    const problem = validateOutfit(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    const outfitId = editingId ?? (await createOutfit(draft));
    if (editingId !== null) await updateOutfit(editingId, draft);
    navigate(`/outfit/${outfitId}`, { replace: true });
  };

  if (!loaded || garments === undefined) return <div className="sub-page" aria-busy="true" />;

  const sel = selected !== null ? items[selected] : undefined;

  return (
    <div className="sub-page editor">
      <header className="sub-page__header">
        <Link
          to={editingId !== null ? `/outfit/${editingId}` : '/outfits'}
          className="icon-button icon-button--plain"
          aria-label="Volver sin guardar"
        >
          <BackIcon size={22} />
        </Link>
        <input
          className="editor__name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre del outfit"
          aria-label="Nombre del outfit"
          maxLength={40}
        />
        <button type="button" className="btn btn--primary" style={{ minHeight: 40, padding: '0 18px' }} onClick={save} disabled={saving}>
          Guardar
        </button>
      </header>

      <div className="sub-page__body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {error && (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        )}

        <CollageCanvas
          items={items}
          garments={lookup}
          onChange={setItems}
          selected={selected}
          onSelect={setSelected}
          label="Lienzo del outfit: arrastra para mover, pellizca con dos dedos para escalar y girar"
        />

        {items.length === 0 && (
          <p className="page-subtitle" style={{ textAlign: 'center', margin: 0 }}>
            Toca una prenda de abajo para agregarla al collage.
          </p>
        )}

        {sel && selected !== null && (
          <div role="toolbar" aria-label="Prenda seleccionada" className="editor__toolbar">
            <button type="button" className="chip-toggle" onClick={() => change((i) => moveLayer(i, selected, 1))}>
              Adelante
            </button>
            <button type="button" className="chip-toggle" onClick={() => change((i) => moveLayer(i, selected, -1))}>
              Atrás
            </button>
            <button type="button" className="chip-toggle" aria-label="Achicar" onClick={() => change((i) => updateItem(i, selected, { scale: sel.scale / 1.15 }))}>
              −
            </button>
            <button type="button" className="chip-toggle" aria-label="Agrandar" onClick={() => change((i) => updateItem(i, selected, { scale: sel.scale * 1.15 }))}>
              +
            </button>
            <button type="button" className="chip-toggle" aria-label="Girar" onClick={() => change((i) => updateItem(i, selected, { rotation: sel.rotation + 15 }))}>
              ↻
            </button>
            <button
              type="button"
              className="chip-toggle"
              style={{ color: 'var(--color-danger)' }}
              onClick={() => {
                change((i) => removeItem(i, selected));
                setSelected(null);
              }}
            >
              Quitar
            </button>
          </div>
        )}

        <details className="editor__occasion">
          <summary>Ocasión {occasion ? `· ${OCCASIONS.find((o) => o.id === occasion)?.label}` : '(opcional)'}</summary>
          <div className="chip-group__list" style={{ marginTop: 10 }}>
            {OCCASIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                className="chip-toggle"
                aria-pressed={occasion === o.id}
                onClick={() => setOccasion(occasion === o.id ? undefined : o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </details>
      </div>

      <section className="tray" aria-label="Tus prendas">
        {tabs.length === 0 ? (
          <p className="page-subtitle" style={{ padding: '0 20px' }}>
            Aún no tienes prendas. <Link to="/prenda/nueva">Agrega la primera</Link>.
          </p>
        ) : (
          <>
            <div className="tray__tabs" role="tablist">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  className="tray__tab"
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="tray__list">
              {trayGarments.map((g) => (
                <TrayItem key={g.id} garment={g} inCollage={items.some((i) => i.garmentId === g.id)} onAdd={() => addOrSelect(g)} />
              ))}
            </div>
          </>
        )}
        <p className="page-subtitle" style={{ margin: '8px 20px 0', fontSize: 12 }}>
          Arrastra para mover · pellizca con dos dedos para escalar y girar
        </p>
      </section>
    </div>
  );
}
