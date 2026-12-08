import { expect, test } from '@playwright/test';

test('rutina → entreno → recuperación tras recargar → récord', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept());
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });

  // Crear la rutina «Pecho» con 2 series de press de banca
  await nav.getByRole('link', { name: /Rutinas/ }).click();
  await page.getByRole('button', { name: '+ Nueva' }).click();
  await page.getByLabel('Nombre').fill('Pecho');
  await page.getByRole('button', { name: '+ Añadir ejercicio' }).click();
  await page.getByLabel('Buscar ejercicio').fill('press de banca');
  await page.getByRole('button', { name: 'Press de banca', exact: true }).click();
  await page.getByLabel('Series', { exact: true }).fill('2');
  await page.getByLabel('Series', { exact: true }).press('Tab');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Pecho' })).toBeVisible();

  // Primer entreno: 60 × 8
  await nav.getByRole('link', { name: /Entrenar/ }).click();
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Pecho' }).click();
  await page.getByLabel('Peso serie 1').fill('60');
  await page.getByLabel('Peso serie 1').press('Tab');
  await page.getByLabel('Reps serie 1').fill('8');
  await page.getByLabel('Reps serie 1').press('Tab');
  await page.getByRole('button', { name: 'Completar serie 1' }).click();
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();

  // Recargar a mitad de entreno: todo sigue ahí
  await page.reload();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('60');
  await expect(page.getByRole('button', { name: 'Completar serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();

  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByRole('heading', { name: '¡Entreno terminado!' })).toBeVisible();
  await page.getByRole('button', { name: 'Listo' }).click();

  // Segundo entreno: 70 × 8 → récord
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Pecho' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('60');
  await page.getByLabel('Peso serie 1').fill('70');
  await page.getByLabel('Peso serie 1').press('Tab');
  await page.getByRole('button', { name: 'Completar serie 1' }).click();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('🏆 Récords')).toBeVisible();
  await expect(page.getByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeVisible();
});
