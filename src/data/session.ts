import { useEffect, useState } from 'react';
import type { User } from '../domain/models/user';
import { ensureDefaultUsers, getUser } from './repositories/users';

/** Sesión en este teléfono: el id del usuario que ingresó. Dura hasta "Cerrar sesión". */
const SESSION_KEY = 'miauwfits.session';

function read(): number | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const id = raw ? Number(raw) : NaN;
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function startSession(userId: number): void {
  try {
    localStorage.setItem(SESSION_KEY, String(userId));
  } catch {
    // Sin almacenamiento la sesión dura lo que la pestaña.
  }
  memory = userId;
  notify();
}

export function endSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // nada que borrar
  }
  memory = null;
  notify();
}

let memory: number | null = read();

/** Usuario actual: `undefined` mientras carga, `null` si no hay sesión válida. */
export function useCurrentUser(): User | null | undefined {
  const [id, setId] = useState(memory);
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    const l = () => setId(memory);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (id === null) {
      setUser(null);
      return;
    }
    setUser(undefined);
    ensureDefaultUsers()
      .then(() => getUser(id))
      .then((u) => !cancelled && setUser(u ?? null))
      .catch(() => !cancelled && setUser(null));
    return () => {
      cancelled = true;
    };
  }, [id]);

  return user;
}
