import { useState } from 'react';
import { useAppUpdated } from '../pwa/updates';

/** Aviso dentro de la app: ya hay una versión nueva instalada. No recarga sola para no perder lo que se está editando. */
export function UpdateBanner() {
  const updated = useAppUpdated();
  const [hidden, setHidden] = useState(false);
  if (!updated || hidden) return null;
  return (
    <div className="update-banner" role="status">
      <span>MIAUWFITS se actualizó.</span>
      <button type="button" className="link-button" onClick={() => setHidden(true)}>
        Después
      </button>
      <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
        Ver ahora
      </button>
    </div>
  );
}
