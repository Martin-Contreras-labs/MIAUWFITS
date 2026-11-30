import { Outlet, useLocation } from 'react-router';
import { AppHeader } from './AppHeader';
import { TabBar } from './TabBar';

/** Estructura de las 5 pestañas: encabezado con logo, contenido y barra inferior. */
export function AppShell() {
  // La clave cambia con cada pestaña: el contenido entra animado y la barra de pestañas se queda quieta.
  const { pathname } = useLocation();
  return (
    <div className="app-shell">
      <AppHeader />
      <main key={pathname} className="app-main view-enter">
        <Outlet />
      </main>
      <TabBar />
    </div>
  );
}
