import { useSyncExternalStore } from 'react';

export type Platform = 'ios' | 'android' | 'otro';

/** Detecta la plataforma para mostrar las instrucciones de instalación correctas. */
export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  // iPadOS se presenta como Mac, pero con pantalla táctil.
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/android/i.test(userAgent)) return 'android';
  return 'otro';
}

export function currentPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'otro';
  return detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
}

/** true cuando la app corre instalada (desde el inicio del teléfono). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches === true || navigator.standalone === true;
}

// ---- Captura del aviso "Instalar app" de Chrome/Android ----

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function initInstallCapture(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

export function useCanPromptInstall(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => deferredPrompt !== null,
    () => false,
  );
}

export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  const event = deferredPrompt;
  deferredPrompt = null;
  notify();
  await event.prompt();
  const choice = await event.userChoice;
  return choice.outcome === 'accepted';
}

/**
 * Pide al navegador que no borre los datos locales (IndexedDB, fotos).
 * Importante en iPhone, donde Safari limpia datos de sitios poco usados.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// ---- Primera apertura ----

const WELCOMED_KEY = 'miauwfits.welcomed';

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOMED_KEY) === '1';
  } catch {
    return true;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOMED_KEY, '1');
  } catch {
    // Sin almacenamiento: se volverá a mostrar la bienvenida.
  }
}
