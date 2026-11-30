import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, name: string, password: string) {
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test.describe('Fase 5: usuarios', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('miauwfits.welcomed', '1'));
  });

  test('sin sesión, cualquier pantalla lleva a ingresar y luego vuelve', async ({ page }) => {
    await page.goto('/armario');
    await expect(page).toHaveURL(/\/ingresar$/);
    await login(page, 'gaby', '12345'); // el nombre no distingue mayúsculas
    await expect(page.getByRole('heading', { level: 1, name: 'Armario' })).toBeVisible();
  });

  test('rechaza datos vacíos o incorrectos', async ({ page }) => {
    await page.goto('/ingresar');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
    await expect(page.getByText('Escribe tu contraseña.')).toBeVisible();

    await login(page, 'Gaby', '54321');
    await expect(page.getByRole('alert')).toHaveText('Nombre o contraseña incorrectos.');
    await login(page, 'Pedro', '12345');
    await expect(page.getByRole('alert')).toHaveText('Nombre o contraseña incorrectos.');
  });

  test('Martin ingresa, la sesión sobrevive al recargar y se cierra desde Ajustes', async ({ page }) => {
    await page.goto('/');
    await login(page, 'Martin', '12345');
    await expect(page.getByRole('heading', { name: 'Hola, Martin' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Hola, Martin' })).toBeVisible();

    await page.goto('/ajustes');
    await expect(page.getByText('Sesión iniciada como')).toContainText('Martin');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/ingresar$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/ingresar$/);
  });
});
