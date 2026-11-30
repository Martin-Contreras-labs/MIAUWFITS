import { nameKeyOf, type User } from '../../domain/models/user';
import { hashPassword, newSalt, PBKDF2_ITERATIONS, verifyPassword } from '../auth/password';
import { db } from '../db';

/**
 * Cuentas iniciales. Solo se guarda el hash (el repositorio es público): la contraseña no aparece en el código.
 * Se crean en este orden, así Martin queda con id 1 y Gaby con id 2.
 */
const DEFAULT_USERS: ReadonlyArray<Omit<User, 'id' | 'createdAt'>> = [
  {
    name: 'Martin',
    nameKey: 'martin',
    salt: 'vQ022owYfjW5QAcdqnky1w==',
    passwordHash: 'zD9VWVXm2QliYUEp2PUUJivebJG7GDIn+9t/ndIlw3o=',
    iterations: 210_000,
  },
  {
    name: 'Gaby',
    nameKey: 'gaby',
    salt: 'g8n1JPuA2xrX1yPkXDDayw==',
    passwordHash: 'ysXZkUmCzuT/CWzr+59EA4fv+4+f/FXo6WIAhDTuK5Q=',
    iterations: 210_000,
  },
];

let seeding: Promise<void> | null = null;

/** Crea las cuentas iniciales si la tabla está vacía. Se puede llamar muchas veces. */
export function ensureDefaultUsers(): Promise<void> {
  seeding ??= db.transaction('rw', db.users, async () => {
    if ((await db.users.count()) > 0) return;
    const now = Date.now();
    for (const u of DEFAULT_USERS) await db.users.add({ ...u, createdAt: now } as User);
  }).catch((error) => {
    seeding = null; // permite reintentar
    throw error;
  });
  return seeding;
}

export async function getUser(id: number): Promise<User | undefined> {
  return db.users.get(id);
}

/** Devuelve el usuario si el nombre (sin importar mayúsculas) y la contraseña coinciden. */
export async function verifyLogin(name: string, password: string): Promise<User | null> {
  await ensureDefaultUsers();
  const user = await db.users.where('nameKey').equals(nameKeyOf(name)).first();
  if (!user) return null;
  return (await verifyPassword(password, user)) ? user : null;
}

/** Cambia la contraseña si la actual es correcta. Devuelve false si no lo es. */
export async function changePassword(userId: number, current: string, next: string): Promise<boolean> {
  const user = await db.users.get(userId);
  if (!user || !(await verifyPassword(current, user))) return false;
  const salt = newSalt();
  await db.users.update(userId, {
    salt,
    iterations: PBKDF2_ITERATIONS,
    passwordHash: await hashPassword(next, salt, PBKDF2_ITERATIONS),
  });
  return true;
}
