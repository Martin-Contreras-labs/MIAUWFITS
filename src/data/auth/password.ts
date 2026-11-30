import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha2';

/** Iteraciones de PBKDF2-SHA256 (recomendación OWASP). En un teléfono tarda unos 200 ms. */
export const PBKDF2_ITERATIONS = 210_000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/**
 * WebCrypto (crypto.subtle) solo existe en páginas seguras: https o localhost. Al abrir el servidor de desarrollo
 * desde el celular (http://192.168.x.x) no está, así que se usa una implementación en JavaScript con el mismo resultado.
 */
const hasWebCrypto = () => typeof crypto !== 'undefined' && typeof crypto.subtle?.deriveBits === 'function';

export async function hashPassword(password: string, saltB64: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  if (!hasWebCrypto()) {
    const bytes = await pbkdf2Async(sha256, new TextEncoder().encode(password), fromBase64(saltB64), { c: iterations, dkLen: 32 });
    return toBase64(bytes);
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(saltB64), iterations },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

export function newSalt(): string {
  // getRandomValues sí existe fuera de https.
  return toBase64(crypto.getRandomValues(new Uint8Array(16)));
}

/** Compara sin cortar en el primer carácter distinto. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPassword(
  password: string,
  stored: { passwordHash: string; salt: string; iterations: number },
): Promise<boolean> {
  return sameHash(await hashPassword(password, stored.salt, stored.iterations), stored.passwordHash);
}
