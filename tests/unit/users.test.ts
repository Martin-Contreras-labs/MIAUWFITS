import { describe, expect, it } from 'vitest';
import { hashPassword, newSalt, sameHash, verifyPassword } from '../../src/data/auth/password';
import { nameKeyOf, validateLogin } from '../../src/domain/models/user';

// Mismos valores que las cuentas iniciales de src/data/repositories/users.ts
const GABY = { salt: 'g8n1JPuA2xrX1yPkXDDayw==', passwordHash: 'ysXZkUmCzuT/CWzr+59EA4fv+4+f/FXo6WIAhDTuK5Q=', iterations: 210_000 };
const MARTIN = { salt: 'vQ022owYfjW5QAcdqnky1w==', passwordHash: 'zD9VWVXm2QliYUEp2PUUJivebJG7GDIn+9t/ndIlw3o=', iterations: 210_000 };

describe('usuarios', () => {
  it('las cuentas iniciales aceptan su contraseña y rechazan otras', async () => {
    expect(await verifyPassword('12345', GABY)).toBe(true);
    expect(await verifyPassword('12345', MARTIN)).toBe(true);
    expect(await verifyPassword('123456', GABY)).toBe(false);
    expect(await verifyPassword('', MARTIN)).toBe(false);
  });

  it('la misma contraseña con otra sal da otro hash', async () => {
    const a = await hashPassword('12345', newSalt(), 1000);
    const b = await hashPassword('12345', newSalt(), 1000);
    expect(a).not.toBe(b);
    expect(sameHash(a, a)).toBe(true);
  });

  it('nombre sin distinguir mayúsculas ni espacios', () => {
    expect(nameKeyOf('  Gaby ')).toBe('gaby');
    expect(nameKeyOf('MARTIN')).toBe('martin');
  });

  it('valida campos vacíos', () => {
    expect(validateLogin(' ', '')).toEqual({ name: 'Escribe tu nombre.', password: 'Escribe tu contraseña.' });
    expect(validateLogin('Gaby', '12345')).toEqual({});
  });
});

describe('cambio de contraseña', () => {
  it('valida la nueva contraseña', async () => {
    const { validatePasswordChange } = await import('../../src/domain/models/user');
    expect(validatePasswordChange('', '12', '1')).toEqual({
      current: 'Escribe tu contraseña actual.',
      next: 'Usa al menos 4 caracteres.',
      confirm: 'Las contraseñas no coinciden.',
    });
    expect(validatePasswordChange('12345', '12345', '12345').next).toMatch(/distinta/);
    expect(validatePasswordChange('12345', 'gatito', 'gatito')).toEqual({});
  });
});

describe('sin WebCrypto (http://192.168.x.x)', () => {
  it('el respaldo en JavaScript da el mismo hash', async () => {
    const { pbkdf2Async } = await import('@noble/hashes/pbkdf2');
    const { sha256 } = await import('@noble/hashes/sha2');
    const salt = Uint8Array.from(atob(GABY.salt), (c) => c.charCodeAt(0));
    const bytes = await pbkdf2Async(sha256, new TextEncoder().encode('12345'), salt, { c: GABY.iterations, dkLen: 32 });
    expect(btoa(String.fromCharCode(...bytes))).toBe(GABY.passwordHash);
  });

  it('hashPassword usa el respaldo cuando crypto.subtle no existe', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis.crypto, 'subtle');
    Object.defineProperty(globalThis.crypto, 'subtle', { value: undefined, configurable: true });
    try {
      expect(await verifyPassword('12345', MARTIN)).toBe(true);
      expect(await verifyPassword('nop', MARTIN)).toBe(false);
    } finally {
      if (original) Object.defineProperty(globalThis.crypto, 'subtle', original);
      else delete (globalThis.crypto as { subtle?: unknown }).subtle;
    }
  });
});
