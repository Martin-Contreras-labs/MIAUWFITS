import { expect, test } from '@playwright/test';
import path from 'node:path';

const FIXTURE = path.join(import.meta.dirname, 'fixtures', 'polera-recortada.png');

test.describe('Agregar prenda: no se pierde al salir', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
  });

  test('sin campo de precio', async ({ page }) => {
    await page.goto('/prenda/nueva');
    await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
    await page.getByRole('button', { name: 'Me gusta, continuar' }).click();
    await expect(page.getByLabel('Talla')).toBeVisible();
    await expect(page.getByLabel('Marca')).toBeVisible();
    await expect(page.getByText('Precio')).toHaveCount(0);
  });

  test('sale al menú a mitad de camino, vuelve y termina', async ({ page }) => {
    await page.goto('/prenda/nueva');
    await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
    await page.getByRole('button', { name: 'Me gusta, continuar' }).click();
    await page.getByLabel('Nombre').fill('Chaleco gris');
    await page.getByRole('group', { name: /^Clima/ }).getByRole('button', { name: 'Frío', exact: true }).click();
    await page.waitForTimeout(800); // deja que se guarde lo escrito

    // Se va a otra pestaña, como al tocar el menú.
    await page.getByRole('link', { name: 'Volver al armario' }).click();
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Outfits' }).click();
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Armario' }).click();
    await page.getByRole('link', { name: /Tienes una prenda a medias/ }).click();

    await expect(page.getByText('Retomamos la prenda que estabas agregando.')).toBeVisible();
    await expect(page.getByText('Paso 3 de 3')).toBeVisible();
    await expect(page.getByLabel('Nombre')).toHaveValue('Chaleco gris');
    await expect(page.getByRole('group', { name: /^Clima/ }).getByRole('button', { name: 'Frío', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // También sobrevive a cerrar y abrir la app.
    await page.reload();
    await expect(page.getByLabel('Nombre')).toHaveValue('Chaleco gris');

    await page.getByRole('group', { name: /^Ocasión/ }).getByRole('button', { name: 'Casual', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar prenda' }).click();
    await expect(page.getByText('Chaleco gris')).toBeVisible();
    await expect(page.getByRole('link', { name: /Tienes una prenda a medias/ })).toHaveCount(0);

    await page.goto('/prenda/nueva');
    await expect(page.getByText('Paso 1 de 3')).toBeVisible();
  });

  test('"Empezar de nuevo" descarta lo guardado', async ({ page }) => {
    await page.goto('/prenda/nueva');
    await page.locator('input[type=file][accept="image/png,image/webp"]').first().setInputFiles(FIXTURE);
    await expect(page.getByRole('button', { name: 'Me gusta, continuar' })).toBeVisible();
    await page.goto('/armario');
    await page.goto('/prenda/nueva');
    await expect(page.getByText('Paso 2 de 3')).toBeVisible();
    await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
    await expect(page.getByText('Paso 1 de 3')).toBeVisible();
    await page.goto('/armario');
    await expect(page.getByRole('link', { name: /Tienes una prenda a medias/ })).toHaveCount(0);
  });
});
