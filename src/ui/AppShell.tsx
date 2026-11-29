import { Navigate, Outlet } from 'react-router';
import { hasSeenWelcome } from '../pwa/install';
import { AppHeader } from './AppHeader';
import { TabBar } from './TabBar';

/** Estructura de las 5 pestañas: encabezado con logo, contenido y barra inferior. */
export function AppShell() {
  if (!hasSeenWelcome()) {
    return <Navigate to="/bienvenida" replace />;
  }

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="app-main">
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}
