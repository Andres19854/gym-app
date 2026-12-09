// Única pieza que toca APIs de imagen del navegador (createImageBitmap, <img>, <canvas>). jsdom no las tiene:
// los tests sustituyen este módulo con vi.mock y la prueba E2E la ejercita en Chromium.

/** Imagen decodificada lista para dibujar. `close()` libera la memoria y la URL temporal, si la hubo. */
export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/** Decodifica la imagen respetando la orientación EXIF (las fotos del móvil vienen giradas en los metadatos). */
export async function decodeImage(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Algunos navegadores no decodifican ciertos formatos con createImageBitmap: se prueba con <img>.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Dibuja la imagen a `width × height` sobre fondo blanco (las transparencias no existen en JPEG) y la codifica en JPEG. */
export function encodeJpeg(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('El navegador no permite procesar imágenes'));
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        // Libera la memoria del lienzo enseguida (iOS limita la memoria total de los canvas).
        canvas.width = 0;
        canvas.height = 0;
        if (blob) resolve(blob);
        else reject(new Error('No se pudo crear el JPEG'));
      },
      'image/jpeg',
      quality,
    );
  });
}
