export type User = {
  id: number;
  /** Nombre tal como se muestra ("Gaby") */
  name: string;
  /** Nombre en minúsculas y sin espacios extremos: clave única para ingresar */
  nameKey: string;
  /** PBKDF2-SHA256 en base64. La contraseña nunca se guarda en texto. */
  passwordHash: string;
  salt: string;
  iterations: number;
  createdAt: number;
};

export const nameKeyOf = (name: string) => name.trim().toLocaleLowerCase('es-CL');

export type LoginErrors = Partial<Record<'name' | 'password', string>>;

export function validateLogin(name: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (name.trim().length === 0) errors.name = 'Escribe tu nombre.';
  if (password.length === 0) errors.password = 'Escribe tu contraseña.';
  return errors;
}
