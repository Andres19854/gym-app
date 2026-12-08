import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const publicDir = new URL('../public/', import.meta.url);
const svg = await readFile(new URL('favicon.svg', publicDir), 'utf8');
// Versión "maskable": sin esquinas redondeadas y con el dibujo dentro de la zona segura (80 %).
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace('<g fill="#4f8cff">', '<g fill="#4f8cff" transform="translate(76.8 76.8) scale(0.7)">');

const targets = [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, maskable],
  ['apple-touch-icon.png', 180, maskable],
];

await mkdir(new URL('icons/', publicDir), { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
for (const [file, size, source] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.locator('svg').screenshot({ path: fileURLToPath(new URL(`icons/${file}`, publicDir)), omitBackground: true });
}
await browser.close();
console.log('Iconos generados en public/icons/');
