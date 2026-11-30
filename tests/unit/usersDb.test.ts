import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { changePassword, ensureDefaultUsers, verifyLogin } from '../../src/data/repositories/users';

describe('usuarios en la base', () => {
  it('crea Martin (1) y Gaby (2) una sola vez', async () => {
    await ensureDefaultUsers();
    await ensureDefaultUsers();
    expect((await verifyLogin('Martin', '12345'))?.id).toBe(1);
    expect((await verifyLogin('GABY', '12345'))?.id).toBe(2);
    expect(await verifyLogin('Gaby', 'nope')).toBeNull();
  });

  it('cambia la contraseña solo con la actual correcta', async () => {
    expect(await changePassword(2, 'mal', 'gatito')).toBe(false);
    expect(await changePassword(2, '12345', 'gatito')).toBe(true);
    expect(await verifyLogin('Gaby', '12345')).toBeNull();
    expect((await verifyLogin('Gaby', 'gatito'))?.id).toBe(2);
    expect((await verifyLogin('Martin', '12345'))?.id).toBe(1); // la de Martin no cambia
  });
});
