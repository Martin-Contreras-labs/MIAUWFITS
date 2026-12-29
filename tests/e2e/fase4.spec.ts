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

function localDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Simula Open-Meteo: 7 días templados; `rain` = probabilidad de lluvia de hoy. */
async function mockWeather(page: Page, rain = 10) {
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        current: { temperature_2m: 19 },
        daily: {
          time: Array.from({ length: 7 }, (_, i) => localDate(i)),
          temperature_2m_max: Array(7).fill(22),
          temperature_2m_min: Array(7).fill(12),
          precipitation_probability_max: [rain, 0, 0, 0, 0, 0, 0],
          weather_code: [2, 0, 0, 0, 0, 0, 0],
        },
      },
    }),
  );
}

async function fillCloset(page: Page) {
  await addGarment(page, 'Polera');
  await addGarment(page, 'Jeans', 'Parte inferior');
  await addGarment(page, 'Zapatillas', 'Calzado');
}

test.describe('Fase 4: sugerencias', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
  });

  test.describe('con GPS e internet', () => {
    test.use({ geolocation: { latitude: -33.45, longitude: -70.66 }, permissions: ['geolocation'] });

    test('muestra el clima, sugiere un outfit y lo registra como usado', async ({ page }) => {
      await mockWeather(page);
      await fillCloset(page);
      await page.goto('/');

      await expect(page.getByText('19° · Parcial nublado')).toBeVisible();
      await expect(page.locator('.weather-card').getByText('Templado')).toBeVisible();
      const card = page.getByRole('article', { name: 'Sugerencia 1 de 1' });
      await expect(card).toBeVisible();
      await expect(card.getByText('Polera · Jeans · Zapatillas')).toBeVisible();

      await card.getByRole('button', { name: 'Lo usé hoy' }).click();
      await expect(page.getByText('✓ Registrado como usado hoy')).toBeVisible();
      // Era la única combinación: no se ofrece de nuevo como otra idea.
      await expect(page.getByText('No quedan más ideas para hoy con estas prendas.')).toBeVisible();

      await page.goto('/armario');
      await expect(page.locator('.garment-card', { hasText: 'Zapatillas' }).getByText('Usada hoy')).toBeVisible();

      await page.goto('/');
      await page.getByRole('button', { name: 'Deshacer' }).click();
      await expect(page.getByRole('article', { name: 'Sugerencia 1 de 1' })).toBeVisible();
    });

    test('con lluvia pide calzado o abrigo apto para lluvia', async ({ page }) => {
      await mockWeather(page, 80);
      await fillCloset(page);
      await page.goto('/');
      await expect(page.getByText(/Hay lluvia: necesitas calzado o abrigo/)).toBeVisible();
    });

    test('Guardar abre el editor del collage con las prendas sugeridas', async ({ page }) => {
      await mockWeather(page);
      await fillCloset(page);
      await page.goto('/');
      await page.getByRole('article', { name: 'Sugerencia 1 de 1' }).getByRole('button', { name: 'Guardar' }).click();
      await expect(page).toHaveURL(/\/outfit\/\d+\/editar$/);
      await expect(page.locator('.collage__item')).toHaveCount(3);
    });
  });

  test('sin ubicación ni internet se elige el clima a mano', async ({ page }) => {
    await page.route('https://api.open-meteo.com/**', (route) => route.abort());
    await fillCloset(page);
    await page.goto('/');
    await expect(page.getByText('Sin clima no podemos sugerir. ¿Cómo está el día?')).toBeVisible({ timeout: 15_000 });
    await page.locator('.climate-prompt').getByRole('button', { name: 'Templado' }).click();
    await expect(page.getByRole('article', { name: 'Sugerencia 1 de 1' })).toBeVisible();

    // La hoja de clima permite cambiarlo; con Frío no hay abrigo, así que avisa qué falta.
    await page.locator('.weather-card').click();
    await page.getByRole('dialog', { name: 'Elegir clima' }).getByRole('button', { name: /Frío/ }).click();
    await expect(page.getByText(/Te falta/)).toBeVisible();
  });

  test('Ajustes: repetir es a elección, sin límite o de 2 a 14 días', async ({ page }) => {
    await page.goto('/ajustes');
    await expect(page.getByRole('radio', { name: 'Sin límite' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio', { name: 'Elegir días' }).click();
    await expect(page.getByText('No repetir hasta pasados 4 días')).toBeVisible();
    await page.getByRole('button', { name: 'Más días' }).click();
    await expect(page.getByText('No repetir hasta pasados 5 días')).toBeVisible();
    await page.reload();
    await expect(page.getByText('No repetir hasta pasados 5 días')).toBeVisible();
    await page.getByRole('radio', { name: 'Sin límite' }).click();
    await expect(page.getByText(/No repetir hasta/)).toHaveCount(0);
  });
});
