import { useMemo, useState } from 'react';
import type { Suggestion } from '../../domain/engine/types';
import type { Garment } from '../../domain/models/garment';
import { CollageCanvas, type GarmentLookup } from '../collage/CollageCanvas';
import { collageItems } from './suggestionActions';

type Props = {
  suggestion: Suggestion;
  index: number;
  total: number;
  /** Etiqueta extra, p. ej. "De tu plan" */
  badge?: string;
  /** Prendas que no calzan exacto con el clima o la ocasión, sumadas para variar */
  borrowed: Garment[];
  lookup: GarmentLookup;
  onWear: () => Promise<void>;
  onSave: () => Promise<void>;
  onDismiss: () => Promise<void>;
};

export function SuggestionCard({ suggestion, index, total, badge, borrowed, lookup, onWear, onSave, onDismiss }: Props) {
  const items = useMemo(() => collageItems(suggestion.garments), [suggestion.garments]);
  const [busy, setBusy] = useState(false);
  const names = suggestion.garments.map((g) => g.name).join(' · ');

  const run = (action: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="suggestion" aria-label={`Sugerencia ${index + 1} de ${total}`}>
      <div className="suggestion__top">
        <span className="suggestion__count">
          Idea {index + 1} de {total} {badge && <span className="suggestion__badge">{badge}</span>}
        </span>
        <button type="button" className="link-button" onClick={run(onDismiss)} disabled={busy}>
          Descartar
        </button>
      </div>
      <CollageCanvas items={items} garments={lookup} className="collage--thumb" label={`Outfit sugerido: ${names}`} />
      <p className="suggestion__names">{names}</p>
      {borrowed.length > 0 && (
        <p className="suggestion__note">
          Para variar: {borrowed.map((g) => g.name).join(' y ')} no calza exacto con el clima o la ocasión.
        </p>
      )}
      <div className="suggestion__actions">
        <button type="button" className="btn btn--secondary" onClick={run(onSave)} disabled={busy}>
          Guardar
        </button>
        <button type="button" className="btn btn--primary" onClick={run(onWear)} disabled={busy}>
          Lo usé hoy
        </button>
      </div>
    </article>
  );
}
