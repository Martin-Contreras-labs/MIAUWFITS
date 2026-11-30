import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const FIXTURE = path.join(import.meta.dirname, 'fixtures', 'polera-recortada.png');

async function addGarment(page: Page, name: string, category?: string) {
  await page.goto('/prenda/nueva');
  await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Me gusta, continuar' }).click();
  await page.getByLabel('Nombre').fill(name);
  if (category) await page.getByRole('group', { name: 'Categoría' }).getByRole('button', { name: category }).click();
  await page.getByRole('group', { name: /^Clima/ }).getByRole('button', { name: 'Templado', exact: true }).click();
  await page.getByRole('group', { name: /^Ocasión/ }).getByRole('button', { name: 'Casual', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar prenda' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Armario' })).toBeVisible();
}

async function login(page: Page, name: string, password: string) {
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: `Hola, ${name}` })).toBeVisible();
}

test.describe('Fase 7: estadísticas, respaldo y cuenta', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('miauwfits.welcomed', '1'));
    await page.goto('/');
    await login(page, 'Gaby', '12345');
  });

  test('estadísticas muestran más y menos usadas', async ({ page }) => {
    await addGarment(page, 'Polera');
    await addGarment(page, 'Jeans', 'Parte inferior');
    await page.goto('/outfit/nuevo');
    await page.getByRole('button', { name: 'Agregar Polera' }).click();
    await page.getByLabel('Nombre del outfit').fill('Domingo');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await page.getByRole('button', { name: 'Lo usé hoy' }).click();
    await expect(page.getByText('✓ Lo usaste hoy')).toBeVisible();

    await page.goto('/estadisticas');
    await expect(page.locator('.stat-tile', { hasText: 'prendas' })).toContainText('2');
    const most = page.locator('.section', { hasText: 'Más usadas' });
    await expect(most.getByText('Polera')).toBeVisible();
    await expect(most.getByText('1 vez · hoy')).toBeVisible();
    await expect(page.locator('.section', { hasText: 'Menos usadas' }).getByText('Nunca usada')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Familias de color' })).toBeVisible();
  });

  test('exporta el respaldo de Gaby y lo importa en la cuenta de Martin', async ({ page }) => {
    await addGarment(page, 'Polera de Gaby');
    await page.goto('/ajustes');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar respaldo' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^miauwfits-gaby-\d{4}-\d{2}-\d{2}\.zip$/);
    const file = await download.path();
    await expect(page.getByText(/Respaldo listo/)).toBeVisible();

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await login(page, 'Martin', '12345');
    await page.goto('/ajustes');
    await page.getByLabel('Archivo de respaldo').setInputFiles({ name: 'respaldo.zip', mimeType: 'application/zip', buffer: await (await import('node:fs/promises')).readFile(file) });
    await expect(page.getByRole('alertdialog')).toContainText('de Gaby tiene 1 prenda');
    await page.getByRole('button', { name: 'Reemplazar' }).click();
    await expect(page.getByText('Respaldo restaurado: 1 prenda y 0 outfits.')).toBeVisible();
    await page.goto('/armario');
    await expect(page.getByText('Polera de Gaby')).toBeVisible();
  });

  test('rechaza un archivo que no es respaldo', async ({ page }) => {
    await page.goto('/ajustes');
    await page.getByLabel('Archivo de respaldo').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('hola') });
    await expect(page.getByText(/No se pudo abrir el archivo/)).toBeVisible();
  });

  test('cambia la contraseña y cierra sesión', async ({ page }) => {
    await page.goto('/ajustes');
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
    const form = page.getByRole('form', { name: 'Cambiar contraseña' });
    await form.getByLabel('Contraseña actual').fill('mala');
    await form.getByLabel('Nueva contraseña', { exact: true }).fill('gatito');
    await form.getByLabel('Repite la nueva contraseña').fill('gatito');
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('La contraseña actual no es correcta.')).toBeVisible();
    await form.getByLabel('Contraseña actual').fill('12345');
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Listo: tu contraseña cambió.')).toBeVisible();

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/ingresar$/);
    await page.getByLabel('Nombre').fill('Gaby');
    await page.getByLabel('Contraseña').fill('12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Nombre o contraseña incorrectos.');
    await login(page, 'Gaby', 'gatito');
  });
});
