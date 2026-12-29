import { MAX_NO_REPEAT_DAYS, MIN_NO_REPEAT_DAYS } from '../../domain/engine/suggest';
import { getNoRepeatDays, setNoRepeatDays } from '../../data/repositories/settings';
import { useLiveQuery } from '../../data/useLiveQuery';

/** Días con los que parte el límite al activarlo. */
const INITIAL_DAYS = 4;

/** Repetir outfits es a elección: sin límite, o los días que se quiera. */
export function RepeatSection() {
  const days = useLiveQuery(getNoRepeatDays, []);
  const limited = days !== undefined && days > 0;

  const option = (label: string, checked: boolean, onClick: () => void) => (
    <button type="button" role="radio" className="chip-toggle" aria-checked={checked} aria-pressed={checked} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <section className="section">
      <h2 className="section__title" id="repetir-titulo">
        Repetir outfits
      </h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="repeat-options" role="radiogroup" aria-labelledby="repetir-titulo">
          {option('Sin límite', days === 0, () => void setNoRepeatDays(0))}
          {option('Elegir días', limited, () => {
            if (!limited) void setNoRepeatDays(INITIAL_DAYS);
          })}
        </div>
        {limited && (
          <div className="repeat-stepper">
            <button
              type="button"
              className="btn btn--secondary"
              aria-label="Menos días"
              disabled={days <= MIN_NO_REPEAT_DAYS}
              onClick={() => void setNoRepeatDays(days - 1)}
            >
              −
            </button>
            <span role="status">No repetir hasta pasados {days} días</span>
            <button
              type="button"
              className="btn btn--secondary"
              aria-label="Más días"
              disabled={days >= MAX_NO_REPEAT_DAYS}
              onClick={() => void setNoRepeatDays(days + 1)}
            >
              +
            </button>
          </div>
        )}
        <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          {limited
            ? 'Si no quedan combinaciones nuevas, algún día puede quedar sin outfit.'
            : 'Un outfit puede volver cuando sea, aunque siempre se intenta variar.'}
        </span>
        <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          El clima usa la ubicación del teléfono. Sin internet, en Hoy puedes elegir Calor, Templado o Frío.
        </span>
      </div>
    </section>
  );
}
