import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { validateLogin, type LoginErrors } from '../../domain/models/user';
import { verifyLogin } from '../../data/repositories/users';
import { startSession, useCurrentUser } from '../../data/session';

/** Pantalla para ingresar con nombre y contraseña. */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const current = useCurrentUser();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [failed, setFailed] = useState(false);
  const [unexpected, setUnexpected] = useState(false);
  const [busy, setBusy] = useState(false);

  const next = (location.state as { from?: string } | null)?.from ?? '/';
  if (current) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateLogin(name, password);
    setErrors(found);
    setFailed(false);
    setUnexpected(false);
    if (Object.keys(found).length > 0 || busy) return;
    setBusy(true);
    try {
      const user = await verifyLogin(name, password);
      if (!user) {
        setFailed(true);
        setPassword('');
        return;
      }
      startSession(user.id);
      navigate(next, { replace: true });
    } catch (error) {
      console.error('[MIAUWFITS] no se pudo ingresar', error);
      setUnexpected(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="welcome login view-enter">
      <img className="welcome__logo login__logo" src="/icons/logo.svg" alt="" width={110} height={110} />
      <h1 className="welcome__title">MIAUWFITS</h1>
      <p className="welcome__lead">Ingresa para ver tu armario.</p>

      <form className="form login__form" onSubmit={submit} noValidate>
        <label className="text-field">
          Nombre
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="words"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'login-name-error' : undefined}
          />
          {errors.name && (
            <span className="field-error" id="login-name-error">
              {errors.name}
            </span>
          )}
        </label>
        <label className="text-field">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
          />
          {errors.password && (
            <span className="field-error" id="login-password-error">
              {errors.password}
            </span>
          )}
        </label>

        {failed && (
          <p className="notice notice--error" role="alert" style={{ margin: 0 }}>
            Nombre o contraseña incorrectos.
          </p>
        )}

        {unexpected && (
          <p className="notice notice--error" role="alert" style={{ margin: 0 }}>
            No se pudo ingresar por un error de la app. Cierra y vuelve a abrir MIAUWFITS; si sigue, avísale a Martin.
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  );
}
