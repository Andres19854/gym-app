import { decodeImage, encodeJpeg, type DecodedImage } from './imageCanvas';
import { fitWithin, PHOTO_MAX_SIDE, PHOTO_QUALITY } from '../../domain/photos';

export const NOT_AN_IMAGE = 'El archivo elegido no es una imagen.';
/** Suele ser una foto HEIC (iPhone) en un navegador que no la abre: el mensaje dice cómo evitarlo. */
export const UNREADABLE_PHOTO =
  'No se pudo abrir la foto: puede que esté en HEIC, un formato que este navegador no lee. Elige otra foto o pon la cámara en JPEG ' +
  '(en el iPhone: Ajustes › Cámara › Formatos › «Más compatible») y hazla de nuevo.';
export const COMPRESS_FAILED = 'No se pudo preparar la foto para guardarla. Vuelve a intentarlo.';

/**
 * Convierte la foto elegida en un JPEG con el lado largo de 1280 px como máximo. Al volver a codificarla se pierden
 * los metadatos EXIF (también la ubicación GPS).
 */
export async function compressPhoto(file: Blob): Promise<Blob> {
  if (file.type && !file.type.startsWith('image/')) throw new Error(NOT_AN_IMAGE);
  let image: DecodedImage;
  try {
    image = await decodeImage(file);
  } catch {
    throw new Error(UNREADABLE_PHOTO);
  }
  try {
    const size = fitWithin(image.width, image.height, PHOTO_MAX_SIDE);
    if (!size) throw new Error(UNREADABLE_PHOTO);
    try {
      return await encodeJpeg(image.source, size.width, size.height, PHOTO_QUALITY);
    } catch {
      throw new Error(COMPRESS_FAILED);
    }
  } finally {
    image.close();
  }
}
