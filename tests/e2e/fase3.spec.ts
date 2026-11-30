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

test.describe('Fase 3: outfits', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
    await addGarment(page, 'Polera');
    await addGarment(page, 'Jeans', 'Parte inferior');
  });

  test('crea un collage, lo marca como usado y favorito', async ({ page }) => {
    await page.goto('/outfits');
    await page.getByRole('link', { name: 'Crear outfit' }).click();
    await page.getByRole('button', { name: 'Agregar Polera' }).click();
    await page.getByRole('tab', { name: 'Parte inferior' }).click();
    await page.getByRole('button', { name: 'Agregar Jeans' }).click();
    await expect(page.locator('.collage__item')).toHaveCount(2);

    // Mover la prenda seleccionada arrastrando
    const item = page.locator('.collage__item--selected');
    const before = await item.evaluate((el) => (el as HTMLElement).style.left);
    const box = (await item.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    expect(await item.evaluate((el) => (el as HTMLElement).style.left)).not.toBe(before);

    await page.getByLabel('Nombre del outfit').fill('Domingo');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('heading', { name: 'Domingo' })).toBeVisible();

    await page.getByRole('button', { name: 'Lo usé hoy' }).click();
    await expect(page.getByText('✓ Lo usaste hoy')).toBeVisible();
    await page.getByRole('button', { name: 'Marcar como favorito' }).click();
    await expect(page.getByRole('button', { name: 'Quitar de favoritos' })).toBeVisible();

    await page.goto('/armario');
    await expect(page.locator('.garment-card', { hasText: 'Jeans' }).getByText('Usada hoy')).toBeVisible();

    await page.goto('/outfits');
    await expect(page.getByRole('button', { name: 'Favoritos · 1' })).toBeVisible();
  });

  test('no guarda un collage vacío', async ({ page }) => {
    await page.goto('/outfit/nuevo');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Agrega al menos una prenda al collage.')).toBeVisible();
  });
});
