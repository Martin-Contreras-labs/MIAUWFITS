import { useState, type FormEvent } from 'react';
import { validatePasswordChange, type PasswordErrors } from '../../domain/models/user';
import { changePassword } from '../../data/repositories/users';
import { endSession } from '../../data/session';
import { useUser } from '../../ui/RequireUser';

/** Cuenta: quién ingresó, cambiar contraseña y cerrar sesión. */
export function AccountSection() {
  const user = useUser();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setErrors({});
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validatePasswordChange(current, next, confirm);
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0 || busy) return;
    setBusy(true);
    try {
      const ok = await changePassword(user.id, current, next);
      if (!ok) {
        setErrors({ current: 'La contraseña actual no es correcta.' });
        return;
      }
      reset();
      setOpen(false);
      setMessage({ ok: true, text: 'Listo: tu contraseña cambió.' });
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, error: string | undefined, auto: string, id: string) => (
    <label className="text-field">
      {label}
      <input
        type="password"
        autoComplete={auto}
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id : undefined}
      />
      {error && (
        <span className="field-error" id={id}>
          {error}
        </span>
      )}
    </label>
  );

  return (
    <section className="section" style={{ marginTop: 6 }}>
      <h2 className="section__title">Cuenta</h2>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span>
          Sesión iniciada como <strong>{user.name}</strong>
        </span>

        {message && (
          <p className={`notice${message.ok ? '' : ' notice--error'}`} role="status" style={{ margin: 0 }}>
            {message.text}
          </p>
        )}

        {open ? (
          <form className="form" style={{ gap: 14 }} onSubmit={submit} noValidate aria-label="Cambiar contraseña">
            {field('Contraseña actual', current, setCurrent, errors.current, 'current-password', 'pw-current-error')}
            {field('Nueva contraseña', next, setNext, errors.next, 'new-password', 'pw-next-error')}
            {field('Repite la nueva contraseña', confirm, setConfirm, errors.confirm, 'new-password', 'pw-confirm-error')}
            <div className="account-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  reset();
                  setOpen(false);
                }}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        ) : (
          <div className="account-actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setMessage(null);
                setOpen(true);
              }}
            >
              Cambiar contraseña
            </button>
            {/* RequireUser lleva a /ingresar; al volver a entrar se parte en Hoy. */}
            <button type="button" className="btn btn--primary" onClick={() => endSession()}>
              Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
