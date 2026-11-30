import { expect, test } from '@playwright/test';

test.describe('Fase 1: base de la PWA', () => {
  test('la primera apertura muestra la bienvenida y luego la pestaña Hoy', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/bienvenida$/);
    await expect(page.getByRole('heading', { name: 'MIAUWFITS' })).toBeVisible();

    await page.getByRole('button', { name: 'Comenzar' }).click();
    await expect(page).toHaveURL(/\/ingresar$/);
    await page.getByLabel('Nombre').fill('Gaby');
    await page.getByLabel('Contraseña').fill('12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('heading', { name: 'Hola, Gaby' })).toBeVisible();
  });

  test('las 5 pestañas navegan', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
    await page.goto('/');

    const nav = page.getByRole('navigation', { name: 'Principal' });
    for (const [tab, heading] of [
      ['Armario', 'Armario'],
      ['Outfits', 'Outfits'],
      ['Semana', 'Semana'],
      ['Estadísticas', 'Estadísticas'],
      ['Hoy', 'Hola, Gaby'],
    ] as const) {
      await nav.getByRole('link', { name: tab }).click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
  });

  test('el tema gris se guarda al recargar', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('miauwfits.welcomed', '1');
      localStorage.setItem('miauwfits.session', '2'); // Gaby
    });
    await page.goto('/ajustes');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rosa');

    await page.getByText('Gris oscuro').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'gris');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'gris');
    await expect(page.getByRole('radio', { name: /Gris oscuro/ })).toBeChecked();
  });

  test('publica un manifiesto instalable', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.name).toBe('MIAUWFITS');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  });
});
