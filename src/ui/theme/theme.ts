import { useSyncExternalStore } from 'react';

export type ThemeName = 'rosa' | 'gris';

export const DEFAULT_THEME: ThemeName = 'rosa';
export const THEME_STORAGE_KEY = 'miauwfits.theme';

/** Color de la barra de estado / `theme-color` para cada tema. */
export const THEME_BAR_COLOR: Record<ThemeName, string> = {
  rosa: '#FFF5F7',
  gris: '#121212',
};

export const THEME_OPTIONS: ReadonlyArray<{ id: ThemeName; label: string; hint: string }> = [
  { id: 'rosa', label: 'Rosado pastel', hint: 'Predeterminado' },
  { id: 'gris', label: 'Gris oscuro', hint: 'Blanco y negro' },
];

/** Convierte cualquier valor guardado en un tema válido (rosado por defecto). */
export function parseTheme(value: string | null | undefined): ThemeName {
  return value === 'gris' ? 'gris' : DEFAULT_THEME;
}

export function readStoredTheme(storage: Pick<Storage, 'getItem'> | null | undefined): ThemeName {
  try {
    return parseTheme(storage?.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function applyTheme(theme: ThemeName, doc: Document = document): void {
  doc.documentElement.dataset.theme = theme;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR_COLOR[theme]);
}

let current: ThemeName = readStoredTheme(safeLocalStorage());
const listeners = new Set<() => void>();

export function getTheme(): ThemeName {
  return current;
}

export function setTheme(theme: ThemeName): void {
  current = theme;
  try {
    safeLocalStorage()?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Sin almacenamiento disponible: el tema dura solo esta sesión.
  }
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): [ThemeName, (theme: ThemeName) => void] {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => DEFAULT_THEME);
  return [theme, setTheme];
}
