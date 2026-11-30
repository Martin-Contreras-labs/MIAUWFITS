import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const FIXTURE = path.join(import.meta.dirname, 'fixtures', 'polera-recortada.png');

/**
 * Usa el camino "Subir imagen ya recortada" para no depender de descargar el modelo de recorte
 * automático en las pruebas. El recorte automático se prueba a mano en el teléfono.
 */
async function addGarment(page: Page, name: string, climate: string) {
  await page.goto('/prenda/nueva');
  await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Me gusta, continuar' }).click();
  await page.getByLabel('Nombre').fill(name);
  await page.getByRole('group', { name: /^Clima/ }).getByRole('button', { name: climate, exact: true }).click();
  await page.getByRole('group', { name: /^Ocasión/ }).getByRole('button', { name: 'Casual', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar prenda' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Armario' })).toBeVisible();
}

test.describe('Fase 2: armario', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
  });

  test('pide los datos obligatorios antes de guardar', async ({ page }) => {
    await page.goto('/prenda/nueva');
    await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
    await page.getByRole('button', { name: 'Me gusta, continuar' }).click();
    await page.getByRole('button', { name: 'Guardar prenda' }).click();
    await expect(page.getByText('Ponle un nombre a la prenda.')).toBeVisible();
    await expect(page.getByText('Elige al menos un clima.')).toBeVisible();
  });

  test('agrega, busca, filtra, edita y archiva', async ({ page }) => {
    await addGarment(page, 'Polera naranja', 'Calor');
    await addGarment(page, 'Polerón', 'Frío');
    await expect(page.getByText('2 prendas')).toBeVisible();

    await page.getByLabel('Buscar en el armario').fill('naranja');
    await expect(page.locator('.garment-card')).toHaveCount(1);
    await page.getByLabel('Buscar en el armario').fill('');

    await page.getByRole('button', { name: /^Filtros/ }).click();
    await page.getByRole('dialog').getByRole('group', { name: 'Clima' }).getByRole('button', { name: 'Frío' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ver 1 prenda' }).click();
    await expect(page.locator('.garment-card')).toHaveCount(1);
    await page.getByRole('button', { name: 'Quitar filtro Frío' }).click();

    await page.locator('.garment-card', { hasText: 'Polera naranja' }).click();
    await page.getByRole('link', { name: 'Editar' }).click();
    await page.getByLabel('Nombre').fill('Polera naranja favorita');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('heading', { name: 'Polera naranja favorita' })).toBeVisible();

    await page.getByRole('button', { name: 'Archivar prenda' }).click();
    await page.getByRole('button', { name: 'Archivar', exact: true }).click();
    await expect(page.getByText('1 prenda', { exact: true })).toBeVisible();
  });

  test('las prendas siguen ahí al recargar', async ({ page }) => {
    await addGarment(page, 'Jeans', 'Templado');
    await page.reload();
    await expect(page.locator('.garment-card', { hasText: 'Jeans' })).toBeVisible();
  });
});
