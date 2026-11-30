import { useNavigate } from 'react-router';
import {
  currentPlatform,
  isStandalone,
  markWelcomeSeen,
  promptInstall,
  requestPersistentStorage,
  useCanPromptInstall,
} from '../../pwa/install';
import { DotsIcon, PlusSquareIcon, ShareIcon } from '../../ui/icons';

function IosSteps() {
  return (
    <ol className="steps card">
      <li>
        <span>
          Abre esta página en <strong>Safari</strong>.
        </span>
      </li>
      <li>
        <span>
          Toca <strong>Compartir</strong> <ShareIcon size={16} style={{ verticalAlign: '-3px' }} /> en la barra inferior.
        </span>
      </li>
      <li>
        <span>
          Elige <strong>Agregar a inicio</strong> <PlusSquareIcon size={16} style={{ verticalAlign: '-3px' }} /> y
          confirma.
        </span>
      </li>
      <li>
        <span>Abre MIAUWFITS desde el ícono del gato en tu pantalla de inicio.</span>
      </li>
    </ol>
  );
}

function AndroidSteps() {
  return (
    <ol className="steps card">
      <li>
        <span>
          Abre esta página en <strong>Chrome</strong>.
        </span>
      </li>
      <li>
        <span>
          Toca el menú <DotsIcon size={16} style={{ verticalAlign: '-3px' }} /> arriba a la derecha.
        </span>
      </li>
      <li>
        <span>
          Elige <strong>Instalar app</strong> (o <strong>Agregar a pantalla principal</strong>).
        </span>
      </li>
    </ol>
  );
}

export function WelcomePage() {
  const navigate = useNavigate();
  const canInstall = useCanPromptInstall();
  const platform = currentPlatform();
  const installed = isStandalone();

  const start = () => {
    markWelcomeSeen();
    void requestPersistentStorage();
    navigate('/', { replace: true });
  };

  return (
    <main className="welcome view-enter">
      <img className="welcome__logo" src="/icons/logo.svg" alt="" width={140} height={140} />
      <h1 className="welcome__title">MIAUWFITS</h1>
      <p className="welcome__lead">Tu armario digital: guarda tu ropa, arma outfits y recibe ideas según el clima.</p>

      {!installed && (
        <>
          <h2 style={{ fontSize: 18, alignSelf: 'flex-start', marginTop: 8 }}>Instálala en tu teléfono</h2>
          {platform === 'ios' ? <IosSteps /> : <AndroidSteps />}
          <p className="page-subtitle" style={{ textAlign: 'left', alignSelf: 'stretch' }}>
            Instalada funciona sin internet y tus datos quedan guardados en el teléfono.
          </p>
        </>
      )}

      <div className="welcome__actions">
        {!installed && canInstall && (
          <button type="button" className="btn btn--secondary btn--block" onClick={() => void promptInstall()}>
            Instalar app
          </button>
        )}
        <button type="button" className="btn btn--primary btn--block" onClick={start}>
          Comenzar
        </button>
      </div>
    </main>
  );
}
