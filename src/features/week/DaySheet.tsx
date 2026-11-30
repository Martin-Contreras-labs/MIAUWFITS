import { useEffect, useRef, useState } from 'react';
import { CLIMATES, OCCASIONS, type Climate, type Occasion } from '../../domain/models/tags';
import { ChipGroup } from '../../ui/ChipGroup';

type ClimateChoice = Climate | 'forecast';

type Props = {
  title: string;
  occasion: Occasion;
  /** null = usar pronóstico */
  climate: Climate | null;
  hasForecast: boolean;
  onSave: (change: { occasion: Occasion; climate: Climate | null }) => void;
  onClose: () => void;
};

/** Hoja para cambiar la ocasión o el clima de un día del plan. */
export function DaySheet({ title, occasion, climate, hasForecast, onSave, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [occ, setOcc] = useState(occasion);
  const [clim, setClim] = useState<ClimateChoice>(climate ?? (hasForecast ? 'forecast' : 'mild'));

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const climateOptions = [...(hasForecast ? [{ id: 'forecast' as const, label: 'Pronóstico' }] : []), ...CLIMATES];

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Cambiar ${title}`}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden="true" />
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>{title}</h2>
        <div className="sheet__body">
          <ChipGroup legend="Ocasión" options={OCCASIONS} value={occ} onChange={setOcc} />
          <ChipGroup<ClimateChoice> legend="Clima" options={climateOptions} value={clim} onChange={setClim} />
        </div>
        <div className="sheet__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onSave({ occasion: occ, climate: clim === 'forecast' ? null : clim })}
          >
            Aplicar y regenerar
          </button>
        </div>
      </div>
    </div>
  );
}
