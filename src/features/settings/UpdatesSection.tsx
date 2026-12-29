import { useState } from 'react';
import { currentPlatform, isStandalone } from '../../pwa/install';
import { enableUpdateNotifications, notificationState } from '../../pwa/updates';

/** Permiso para avisar con una notificación cuando la app se actualiza. */
export function UpdatesSection() {
  const [state, setState] = useState(notificationState);
  const needsInstall = state === 'unsupported' && currentPlatform() === 'ios' && !isStandalone();

  return (
    <section className="section">
      <h2 className="section__title">Avisos</h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span role="status">
          {state === 'granted' && 'Avisos activados: te llegará una notificación cuando la app se actualice sin estar en pantalla.'}
          {state === 'default' && 'Recibe una notificación cuando la app se actualice sin estar en pantalla.'}
          {state === 'denied' && 'Los avisos están bloqueados. Actívalos en los ajustes del teléfono, en las notificaciones de MIAUWFITS.'}
          {state === 'unsupported' &&
            (needsInstall
              ? 'Para recibir avisos en iPhone, primero agrega MIAUWFITS a la pantalla de inicio.'
              : 'Este navegador no permite avisos.')}
        </span>
        {state === 'default' && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={async () => setState(await enableUpdateNotifications())}
          >
            Activar avisos
          </button>
        )}
      </div>
    </section>
  );
}
