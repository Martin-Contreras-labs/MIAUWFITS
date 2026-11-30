import { createContext, useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import type { User } from '../domain/models/user';
import { endedByLogout, useCurrentUser } from '../data/session';
import { hasSeenWelcome } from '../pwa/install';

const UserContext = createContext<User | null>(null);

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

  return (
    <UserContext.Provider value={user}>
      <Outlet />
    </UserContext.Provider>
  );
}
