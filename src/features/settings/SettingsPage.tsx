import { Link, useNavigate } from 'react-router';
import { endSession } from '../../data/session';
import { useUser } from '../../ui/RequireUser';
import { getNoRepeatDays, setNoRepeatDays } from '../../data/repositories/settings';
import { useLiveQuery } from '../../data/useLiveQuery';
import { isStandalone, promptInstall, useCanPromptInstall } from '../../pwa/install';
import { BackIcon } from '../../ui/icons';
import { THEME_OPTIONS, useTheme, type ThemeName } from '../../ui/theme/theme';

const PREVIEW: Record<ThemeName, { bg: string; dots: [string, string, string] }> = {
  rosa: { bg: '#FFF5F7', dots: ['#E8A0BF', '#FADADD', '#C8A2C8'] },
  gris: { bg: '#121212', dots: ['#E0E0E0', '#5C5C5C', '#FFFFFF'] },
};

export function SettingsPage() {
  const [theme, setTheme] = useTheme();
  const canInstall = useCanPromptInstall();
  const installed = isStandalone();
  const noRepeatDays = useLiveQuery(getNoRepeatDays, []);
  const user = useUser();
  const navigate = useNavigate();

  return (
    <div className="app-shell" style={{ paddingBottom: 'calc(24px + var(--safe-bottom))' }}>
      <header className="page-header" style={{ paddingLeft: 8 }}>
        <Link to="/" className="icon-button icon-button--plain" aria-label="Volver">
          <BackIcon size={22} />
        </Link>
        <h1 className="page-title" style={{ fontSize: 22 }}>
          Ajustes
        </h1>
      </header>

      <main className="app-main">
        <section className="section" style={{ marginTop: 6 }}>
          <h2 className="section__title">Cuenta</h2>
          <div className="card account-row">
            <span>
              Sesión iniciada como <strong>{user.name}</strong>
            </span>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                endSession();
                navigate('/ingresar', { replace: true });
              }}
            >
              Cerrar sesión
            </button>
          </div>
        </section>

        <section className="section">
          <h2 className="section__title" id="tema-titulo">
            Tema
          </h2>
          <div className="theme-options" role="radiogroup" aria-labelledby="tema-titulo">
            {THEME_OPTIONS.map((option) => (
              <label key={option.id} className="theme-option">
                <input
                  type="radio"
                  name="tema"
                  value={option.id}
                  checked={theme === option.id}
                  onChange={() => setTheme(option.id)}
                />
                <span
                  className="theme-option__preview"
                  style={{
                    background: PREVIEW[option.id].bg,
                    border: option.id === 'rosa' ? '1px solid #F3D3DD' : 'none',
                  }}
                  aria-hidden="true"
                >
                  {PREVIEW[option.id].dots.map((color) => (
                    <span key={color} className="theme-option__dot" style={{ background: color }} />
                  ))}
                </span>
                <span className="theme-option__label">{option.label}</span>
                <span className="theme-option__hint">{option.hint}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="section">
          <h2 className="section__title" id="repetir-titulo">
            Sugerencias
          </h2>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span>No repetir un outfit hasta pasados</span>
            <div className="repeat-options" role="radiogroup" aria-labelledby="repetir-titulo">
              {([4, 5] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  role="radio"
                  className="chip-toggle"
                  aria-checked={noRepeatDays === days}
                  aria-pressed={noRepeatDays === days}
                  onClick={() => setNoRepeatDays(days)}
                >
                  {days} días
                </button>
              ))}
            </div>
            <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              El clima usa la ubicación del teléfono. Sin internet, en Hoy puedes elegir Calor, Templado o Frío.
            </span>
          </div>
        </section>

        <section className="section">
          <h2 className="section__title">App</h2>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span>{installed ? 'MIAUWFITS está instalada en este teléfono.' : 'MIAUWFITS se está usando desde el navegador.'}</span>
            {!installed && canInstall && (
              <button type="button" className="btn btn--primary" onClick={() => void promptInstall()}>
                Instalar app
              </button>
            )}
            {!installed && !canInstall && (
              <Link to="/bienvenida" className="btn btn--secondary">
                Ver cómo instalarla
              </Link>
            )}
          </div>
        </section>

        <footer
          style={{ marginTop: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <img src="/icons/logo.svg" alt="Logo de MIAUWFITS" width={36} height={36} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>MIAUWFITS</span>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>v{__APP_VERSION__}</span>
        </footer>
      </main>
    </div>
  );
}
