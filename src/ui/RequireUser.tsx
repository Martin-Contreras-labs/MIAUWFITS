import { createContext, useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import type { User } from '../domain/models/user';
import { endedByLogout, useCurrentUser } from '../data/session';
import { hasSeenWelcome } from '../pwa/install';

const UserContext = createContext<User | null>(null);

const TAB_PATHS = new Set(['/', '/armario', '/outfits', '/semana', '/estadisticas']);

/** Usuario que ingresó. Solo se usa dentro de las rutas protegidas. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error('useUser fuera de RequireUser');
  return user;
}

/** Protege las rutas: primero la bienvenida, después el ingreso. */
export function RequireUser() {
  const location = useLocation();
  const user = useCurrentUser();

  if (!hasSeenWelcome()) return <Navigate to="/bienvenida" replace />;
  if (user === undefined) return <div aria-busy="true" />;
  if (user === null) {
    const from = endedByLogout() ? '/' : location.pathname + location.search;
    return <Navigate to="/ingresar" replace state={{ from }} />;
  }

  // Pantallas con pestañas: las anima AppShell. Las demás (detalle, editor, Ajustes) entran animadas aquí.
  const inTabs = TAB_PATHS.has(location.pathname);
  return (
    <UserContext.Provider value={user}>
      <div key={inTabs ? 'tabs' : location.pathname} className={inTabs ? 'view-root' : 'view-root view-enter'}>
        <Outlet />
      </div>
    </UserContext.Provider>
  );
}
