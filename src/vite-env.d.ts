/// <reference types="vite/client" />

/** Versión de package.json, inyectada por Vite en vite.config.ts. */
declare const __APP_VERSION__: string;

// Safari en iPhone expone `navigator.standalone` cuando la app se abre desde el inicio.
interface Navigator {
  standalone?: boolean;
}

// Evento de Chrome/Android para ofrecer "Instalar app".
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface WindowEventMap {
  beforeinstallprompt: BeforeInstallPromptEvent;
}
