import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './ui/theme/tokens.css';
import './ui/global.css';
import './ui/components.css';
import './ui/motion.css';
import { App } from './App';
import { initInstallCapture, isStandalone, requestPersistentStorage } from './pwa/install';
import { initUpdateChecks } from './pwa/updates';
import { applyTheme, getTheme } from './ui/theme/theme';

applyTheme(getTheme());
initInstallCapture();
initUpdateChecks();
if (isStandalone()) {
  void requestPersistentStorage();
}

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
