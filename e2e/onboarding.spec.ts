import { expect, test } from '@playwright/test';

test('bienvenida → plantilla → primer entreno, y la ayuda con enlace directo', async ({ page }) => {
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });

  // Paso 1: el ciclo y la unidad (el radio está oculto: se pulsa su etiqueta)
  await expect(page.getByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.getByText('Libras (lb)', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Libras (lb)' })).toBeChecked();
  await page.getByRole('button', { name: /Siguiente/ }).click();

  // Paso 2: las pestañas. Paso 3: una plantilla
  await expect(page.getByRole('heading', { level: 1, name: 'Las 5 pestañas' })).toBeVisible();
  await page.getByRole('button', { name: /Siguiente/ }).click();
  await page.getByRole('button', { name: 'Usar la plantilla Full body 3 días' }).click();

  // Entrenar propone la primera rutina de la plantilla
  await expect(nav).toBeVisible();
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Full body A' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Full body A' })).toBeVisible();
  const press = page.getByRole('region', { name: 'Prensa de piernas' });
  await expect(press.getByTestId('set-row')).toHaveCount(3);

  // Consejo de primera vez dentro de la página: se puede apuntar la serie sin cerrarlo
  const tip = page.getByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' });
  await expect(tip).toBeVisible();
  await press.getByLabel('Peso serie 1').fill('100');
  await press.getByLabel('Peso serie 1').press('Tab');
  await press.getByRole('button', { name: 'Completar serie 1' }).click();
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();
  await tip.getByRole('button', { name: 'Entendido' }).click();
  await expect(tip).toHaveCount(0);

  // Al volver al inicio no sale otra vez la bienvenida: sale el entreno en curso
  await page.goto('./');
  await expect(page.getByText('Entreno en curso:')).toBeVisible();
  await nav.getByRole('link', { name: /Rutinas/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Full body A' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Full body B' })).toBeVisible();

  // La unidad elegida está en Ajustes
  await nav.getByRole('link', { name: /Más/ }).click();
  await page.getByRole('link', { name: /Ajustes/ }).click();
  await expect(page.getByLabel('Unidad de peso')).toHaveValue('lb');

  // Ayuda: enlace directo a una entrada
  await page.goto('./#/more/help#rpe');
  const rpe = page.getByRole('article', { name: 'RPE' });
  await expect(rpe).toHaveClass(/is-target/);
  await expect(rpe).toBeInViewport();
});
