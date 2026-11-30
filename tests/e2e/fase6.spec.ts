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

test.describe('Fase 6: semana', () => {
  test.use({ geolocation: { latitude: -33.45, longitude: -70.66 }, permissions: ['geolocation'] });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
    await page.route('https://api.open-meteo.com/**', (route) =>
      route.fulfill({
        json: {
          current: { temperature_2m: 19 },
          daily: {
            time: Array.from({ length: 7 }, (_, i) => localDate(i)),
            temperature_2m_max: Array(7).fill(22),
            temperature_2m_min: Array(7).fill(12),
            precipitation_probability_max: Array(7).fill(0),
            weather_code: Array(7).fill(1),
          },
        },
      }),
    );
    await addGarment(page, 'Polera A');
    await addGarment(page, 'Polera B');
    await addGarment(page, 'Jeans', 'Parte inferior');
    await addGarment(page, 'Zapatillas', 'Calzado');
  });

  test('arma la semana sin repetir, fija un día y lo respeta al regenerar', async ({ page }) => {
    await page.goto('/semana');
    const days = page.locator('.plan-day');
    await expect(days).toHaveCount(7);
    const today = days.nth(0);
    const tomorrow = days.nth(1);
    await expect(today.getByRole('heading', { name: /^Hoy/ })).toBeVisible();
    await expect(today.locator('.plan-day__names')).toContainText('Jeans · Zapatillas');
    await expect(tomorrow.locator('.plan-day__names')).toContainText('Jeans · Zapatillas');

    // Hoy y mañana usan poleras distintas.
    const mainToday = (await today.locator('.plan-day__names p').first().innerText()).split(' · ')[0];
    const mainTomorrow = (await tomorrow.locator('.plan-day__names p').first().innerText()).split(' · ')[0];
    expect(mainToday).not.toBe(mainTomorrow);
    // Solo hay 2 combinaciones: el tercer día explica que ya se usaron en los últimos 5 días.
    await expect(days.nth(2).getByRole('status')).toContainText('últimos 5 días');

    await tomorrow.getByRole('button', { name: 'Fijar' }).click();
    await expect(tomorrow.getByRole('button', { name: 'Fijado' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Regenerar semana' }).click();
    await expect(tomorrow.locator('.plan-day__names p').first()).toContainText(mainTomorrow);
    await expect(tomorrow.getByRole('button', { name: 'Otra idea' })).toBeDisabled();

    // Cambiar la ocasión de un día lo regenera para esa ocasión.
    await days.nth(3).getByRole('button', { name: 'Cambiar' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'Formal' }).click();
    await sheet.getByRole('button', { name: 'Aplicar y regenerar' }).click();
    await expect(days.nth(3).locator('.chip', { hasText: 'Formal' })).toBeVisible();
    await expect(days.nth(3).getByRole('status')).toContainText('Te falta');

    // El plan de hoy aparece primero en Hoy.
    await page.goto('/');
    const first = page.getByRole('article', { name: /Sugerencia 1 de/ });
    await expect(first.getByText('De tu plan')).toBeVisible();
    await expect(first.getByText(`${mainToday} · Jeans · Zapatillas`)).toBeVisible();
  });
});
