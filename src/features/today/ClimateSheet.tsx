import { useEffect, useRef } from 'react';
import type { Climate } from '../../domain/models/tags';
import { SnowflakeIcon, SunIcon, CloudIcon } from '../../ui/icons';

const OPTIONS: Array<{ id: Climate; label: string; hint: string; icon: typeof SunIcon }> = [
  { id: 'hot', label: 'Calor', hint: 'Más de 24 °C', icon: SunIcon },
  { id: 'mild', label: 'Templado', hint: 'Entre 15 y 24 °C', icon: CloudIcon },
  { id: 'cold', label: 'Frío', hint: 'Menos de 15 °C', icon: SnowflakeIcon },
];

type Props = {
  value: Climate | null;
  /** Hay pronóstico real: se puede volver a usarlo */
  canUseForecast: boolean;
  onChoose: (climate: Climate | null) => void;
  onClose: () => void;
};

/** Hoja inferior para elegir el clima a mano (sin internet o si el pronóstico no calza). */
export function ClimateSheet({ value, canUseForecast, onChoose, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Elegir clima"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden="true" />
        <h2 style={{ fontSize: 20, marginBottom: 4 }}>¿Cómo está el día?</h2>
        <p className="page-subtitle" style={{ marginBottom: 14 }}>
          Las sugerencias usarán este clima solo por hoy.
        </p>
        <div className="climate-options">
          {OPTIONS.map(({ id, label, hint, icon: IconCmp }) => (
            <button
              key={id}
              type="button"
              className="climate-option"
              aria-pressed={value === id}
              onClick={() => onChoose(id)}
            >
              <IconCmp size={26} />
              <strong>{label}</strong>
              <span>{hint}</span>
            </button>
          ))}
        </div>
        {canUseForecast && value !== null && (
          <button type="button" className="btn btn--secondary btn--block" style={{ marginTop: 14 }} onClick={() => onChoose(null)}>
            Usar el pronóstico
          </button>
        )}
      </div>
    </div>
  );
}
