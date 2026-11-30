import { useEffect, useState } from 'react';
import type { User } from '../domain/models/user';
import { getTheme, parseTheme, setTheme, subscribeTheme } from '../ui/theme/theme';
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

/** Cada usuario recuerda su tema (p. ej. Gaby rosado, Martin gris). */
const themeKey = (userId: number) => `miauwfits.theme.u${userId}`;

function restoreThemeFor(userId: number): void {
  try {
    const saved = localStorage.getItem(themeKey(userId));
    setTheme(parseTheme(saved));
  } catch {
    // sin almacenamiento: se queda el tema actual
  }
}

subscribeTheme(() => {
  if (memory === null) return;
  try {
    localStorage.setItem(themeKey(memory), getTheme());
  } catch {
    // nada
  }
});

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function startSession(userId: number): void {
  try {
    localStorage.setItem(SESSION_KEY, String(userId));
  } catch {
    // Sin almacenamiento la sesión dura lo que la pestaña.
  }
  memory = userId;
  loggedOut = false;
  restoreThemeFor(userId);
  notify();
}

export function endSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // nada que borrar
  }
  memory = null;
  loggedOut = true;
  notify();
}

let memory: number | null = read();
let loggedOut = false;

/** true si la sesión terminó con "Cerrar sesión" (no se vuelve a la pantalla anterior al entrar). */
export function endedByLogout(): boolean {
  return loggedOut;
}

/** Id del usuario con sesión. Lo usan los repositorios para leer y escribir solo sus datos. */
export function currentUserId(): number | null {
  return memory;
}

export function requireUserId(): number {
  if (memory === null) throw new Error('No hay sesión iniciada');
  return memory;
}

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
