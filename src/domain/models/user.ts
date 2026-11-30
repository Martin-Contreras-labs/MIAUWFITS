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

export const MIN_PASSWORD_LENGTH = 4;

export type PasswordErrors = Partial<Record<'current' | 'next' | 'confirm', string>>;

export function validatePasswordChange(current: string, next: string, confirm: string): PasswordErrors {
  const errors: PasswordErrors = {};
  if (current.length === 0) errors.current = 'Escribe tu contraseña actual.';
  if (next.length < MIN_PASSWORD_LENGTH) errors.next = `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  else if (next === current) errors.next = 'La nueva contraseña debe ser distinta de la actual.';
  if (confirm !== next) errors.confirm = 'Las contraseñas no coinciden.';
  return errors;
}
