import { useEffect, useRef, useState } from 'react';
import { NO_FILTERS, type ClosetFilters } from '../../domain/closetFilter';
import { CLIMATES, COLOR_FAMILIES, OCCASIONS, SEASONS, STYLES } from '../../domain/models/tags';
import { ChipGroup } from '../../ui/ChipGroup';

type Props = {
  initial: ClosetFilters;
  countFor: (filters: ClosetFilters) => number;
  onApply: (filters: ClosetFilters) => void;
  onClose: () => void;
};

export function FilterSheet({ initial, countFor, onApply, onClose }: Props) {
  const [f, setF] = useState<ClosetFilters>(initial);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const count = countFor(f);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Filtros del armario"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden="true" />
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>Filtros</h2>
        <div className="sheet__body">
          <ChipGroup legend="Clima" multiple options={CLIMATES} value={f.climates} onChange={(climates) => setF({ ...f, climates })} />
          <ChipGroup legend="Ocasión" multiple options={OCCASIONS} value={f.occasions} onChange={(occasions) => setF({ ...f, occasions })} />
          <ChipGroup legend="Estilo" multiple options={STYLES} value={f.styles} onChange={(styles) => setF({ ...f, styles })} />
          <ChipGroup legend="Temporada" multiple options={SEASONS} value={f.seasons} onChange={(seasons) => setF({ ...f, seasons })} />
          <ChipGroup
            legend="Familia de color"
            multiple
            options={COLOR_FAMILIES}
            value={f.colorFamilies}
            onChange={(colorFamilies) => setF({ ...f, colorFamilies })}
          />
        </div>
        <div className="sheet__actions">
          <button type="button" className="btn btn--secondary" onClick={() => setF({ ...NO_FILTERS, category: f.category })}>
            Limpiar
          </button>
          <button type="button" className="btn btn--primary" onClick={() => onApply(f)}>
            Ver {count} {count === 1 ? 'prenda' : 'prendas'}
          </button>
        </div>
      </div>
    </div>
  );
}
