import { Outlet } from 'react-router';
import { AppHeader } from './AppHeader';
import { TabBar } from './TabBar';

/** Estructura de las 5 pestañas: encabezado con logo, contenido y barra inferior. */
export function AppShell() {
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
