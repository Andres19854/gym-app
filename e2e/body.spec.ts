import { expect, test } from '@playwright/test';

// JPEG de 32 × 16 px con orientación EXIF 6 (girar 90°): así lo guarda la cámara de un móvil en vertical.
const EXIF_ROTATED_JPEG =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGD' +
  'EjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2Nj' +
  'Y2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAQACADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAA' +
  'AAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCMBZSQAH//2Q==';

test('cuerpo: peso en dos toques, medidas y fotos comprimidas que se comparan', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept());
  await page.goto('./');
  // App sin usar: sale la bienvenida (sin pestañas). Esta prueba no va de eso, así que la salta.
  await page.getByRole('button', { name: 'Saltar' }).click();
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await nav.getByRole('link', { name: /Cuerpo/ }).click();
  await expect(page.getByRole('radio', { name: 'Peso' })).toBeChecked();

  // Peso: escribir y guardar; la gráfica (Recharts, en un trozo aparte) aparece con su leyenda
  await page.getByLabel('Peso (kg)').fill('80,5');
  await page.getByRole('button', { name: 'Guardar peso' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Peso del .+ guardado: 80,5 kg\.$/);
  await expect(page.getByLabel('Último peso: 80,5 kg')).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Peso corporal' })).toBeVisible();
  await expect(page.locator('.recharts-line-dots circle').first()).toBeVisible();
  await expect(page.locator('.chart-legend')).toContainText('Media 7 días');

  // Corregir el peso de hoy: + y Guardar (sustituye el registro del día, no añade otro)
  await page.getByRole('button', { name: 'Sumar 0,1 kg' }).click();
  await page.getByRole('button', { name: 'Guardar peso' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Peso del .+ guardado: 80,6 kg\.$/);
  await expect(page.getByRole('region', { name: 'Registros del periodo' }).getByRole('listitem')).toHaveCount(1);

  // Medidas: formulario del día y gráfica de la cintura
  await page.getByText('Medidas', { exact: true }).click(); // la etiqueta del segmento (el radio está oculto)
  await page.getByLabel('Cintura (cm)').fill('82');
  await page.getByRole('button', { name: 'Guardar medidas' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Medidas del .+ guardadas\.$/);
  await expect(page.getByRole('figure', { name: 'Cintura' })).toContainText('Último: 82 cm · primer registro');

  // Fotos: una imagen de 2000 × 1500 se guarda como JPEG de 1280 × 960
  await page.getByText('Fotos', { exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1500;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgb(200, 80, 40)';
    ctx.fillRect(0, 0, 2000, 1500);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const file = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
  await page.getByLabel('Elegir de la galería').setInputFiles(file);
  await expect(page.getByRole('status')).toHaveText(/^Foto de frente del .+ guardada\.$/);
  await page.getByLabel('Elegir de la galería').setInputFiles({ ...file, name: 'foto-2.png' });
  const thumbs = page.getByRole('button', { name: /^Ver foto de frente del / });
  await expect(thumbs).toHaveCount(2);

  await thumbs.first().click();
  const sheet = page.getByRole('dialog');
  const full = sheet.getByRole('img');
  await expect(full).toHaveJSProperty('naturalWidth', 1280);
  await expect(full).toHaveJSProperty('naturalHeight', 960);
  expect(await full.evaluate(async (img: HTMLImageElement) => (await (await fetch(img.src)).blob()).type)).toBe('image/jpeg');

  // Comparar desde la foto y volver a la cuadrícula
  await sheet.getByRole('link', { name: 'Comparar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Comparar fotos' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Antes: foto de frente/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Después: foto de frente/ })).toBeVisible();
  await expect(page.getByText('Las dos fotos son del mismo día')).toBeVisible();
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByRole('radio', { name: 'Fotos' })).toBeChecked();
  await expect(thumbs).toHaveCount(2);

  // Una foto con orientación EXIF 6 se guarda ya girada: vertical (16 × 32) y sin EXIF
  await page.getByText('Lado', { exact: true }).click();
  await page.getByLabel('Elegir de la galería').setInputFiles({ name: 'vertical.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(EXIF_ROTATED_JPEG, 'base64') });
  await expect(page.getByRole('status')).toHaveText(/^Foto de lado del .+ guardada\.$/);
  await page.getByRole('button', { name: /^Ver foto de lado del / }).click();
  const rotated = page.getByRole('dialog').getByRole('img');
  await expect(rotated).toHaveJSProperty('naturalWidth', 16);
  await expect(rotated).toHaveJSProperty('naturalHeight', 32);
});
