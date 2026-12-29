import { useSyncExternalStore } from 'react';

/** Debe coincidir con public/sw-updates.js. */
const SYNC_TAG = 'miauwfits-update';
const CHECK_EVERY_MS = 60 * 60 * 1000;

let updated = false;
const listeners = new Set<() => void>();

type PeriodicSyncRegistration = ServiceWorkerRegistration & {
  periodicSync?: { register(tag: string, options: { minInterval: number }): Promise<void> };
};

async function checkForUpdate(): Promise<void> {
  try {
    await (await navigator.serviceWorker.getRegistration())?.update();
  } catch {
    // Sin internet: se vuelve a intentar en la próxima revisión.
  }
}

/** En Android con la app instalada, Chrome revisa cada cierto tiempo aunque esté cerrada. */
async function registerBackgroundCheck(): Promise<void> {
  try {
    const registration: PeriodicSyncRegistration = await navigator.serviceWorker.ready;
    await registration.periodicSync?.register(SYNC_TAG, { minInterval: 12 * CHECK_EVERY_MS });
  } catch {
    // iPhone, o Chrome sin la app instalada: no está disponible.
  }
}

/**
 * Busca versiones nuevas al salir de la app, al volver y cada hora.
 * La notificación la muestra el service worker (public/sw-updates.js) si la app no está en pantalla.
 */
export function initUpdateChecks(): void {
  if (!('serviceWorker' in navigator)) return;
  // En la primera instalación también cambia el controlador, pero no es una actualización.
  let hadController = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      updated = true;
      listeners.forEach((listener) => listener());
    }
    hadController = true;
  });
  document.addEventListener('visibilitychange', () => void checkForUpdate());
  window.setInterval(() => void checkForUpdate(), CHECK_EVERY_MS);
  void registerBackgroundCheck();
}

/** true cuando ya se instaló una versión nueva y falta recargar para verla. */
export function useAppUpdated(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => updated,
    () => false,
  );
}

export type NotificationState = NotificationPermission | 'unsupported';

export function notificationState(): NotificationState {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  return Notification.permission;
}

/** Pide el permiso. Debe llamarse desde un toque: iPhone lo exige. */
export async function enableUpdateNotifications(): Promise<NotificationState> {
  if (notificationState() === 'unsupported') return 'unsupported';
  const permission = await Notification.requestPermission();
  void registerBackgroundCheck();
  return permission;
}
