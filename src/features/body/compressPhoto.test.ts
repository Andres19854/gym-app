import { COMPRESS_FAILED, compressPhoto, NOT_AN_IMAGE, UNREADABLE_PHOTO } from './compressPhoto';
import { decodeImage, encodeJpeg } from './imageCanvas';

// jsdom no tiene createImageBitmap ni canvas: se sustituye el módulo que usa esas APIs.
vi.mock('./imageCanvas', () => ({ decodeImage: vi.fn(), encodeJpeg: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

const photo = new File(['raw'], 'foto.jpg', { type: 'image/jpeg' });
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });

function decoded(width: number, height: number) {
  const close = vi.fn();
  vi.mocked(decodeImage).mockResolvedValue({ source: {} as CanvasImageSource, width, height, close });
  return close;
}

test('reduce una foto vertical de 3024 × 4032 a 960 × 1280 en JPEG y libera la imagen', async () => {
  const close = decoded(3024, 4032);
  vi.mocked(encodeJpeg).mockResolvedValue(jpeg);
  await expect(compressPhoto(photo)).resolves.toBe(jpeg);
  expect(decodeImage).toHaveBeenCalledWith(photo);
  expect(encodeJpeg).toHaveBeenCalledWith(expect.anything(), 960, 1280, 0.82);
  expect(close).toHaveBeenCalledTimes(1);
});

test('una foto pequeña no se agranda', async () => {
  decoded(800, 600);
  vi.mocked(encodeJpeg).mockResolvedValue(jpeg);
  await compressPhoto(photo);
  expect(encodeJpeg).toHaveBeenCalledWith(expect.anything(), 800, 600, 0.82);
});

test('rechaza lo que no es una imagen sin intentar decodificarlo', async () => {
  await expect(compressPhoto(new File(['{}'], 'copia.json', { type: 'application/json' }))).rejects.toThrow(NOT_AN_IMAGE);
  expect(decodeImage).not.toHaveBeenCalled();
});

test('si no se puede decodificar (p. ej. HEIC en Chrome), dice cómo arreglarlo', async () => {
  vi.mocked(decodeImage).mockRejectedValue(new DOMException('bad', 'EncodingError'));
  await expect(compressPhoto(new File(['raw'], 'IMG_0001.HEIC', { type: 'image/heic' }))).rejects.toThrow(UNREADABLE_PHOTO);
  expect(UNREADABLE_PHOTO).toContain('Elige otra foto');
  expect(UNREADABLE_PHOTO).toContain('«Más compatible»');
});

test('si falla la codificación, libera la imagen igualmente', async () => {
  const close = decoded(2000, 1000);
  vi.mocked(encodeJpeg).mockRejectedValue(new Error('toBlob null'));
  await expect(compressPhoto(photo)).rejects.toThrow(COMPRESS_FAILED);
  expect(close).toHaveBeenCalledTimes(1);
});

test('una imagen sin medidas no se guarda', async () => {
  const close = decoded(0, 0);
  await expect(compressPhoto(photo)).rejects.toThrow(UNREADABLE_PHOTO);
  expect(encodeJpeg).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledTimes(1);
});

test('si la codificación lanza de forma síncrona, también da el mensaje en español y libera la imagen', async () => {
  const close = decoded(2000, 1000);
  vi.mocked(encodeJpeg).mockImplementation(() => {
    throw new DOMException('x', 'InvalidStateError');
  });
  await expect(compressPhoto(photo)).rejects.toThrow(COMPRESS_FAILED);
  expect(close).toHaveBeenCalledTimes(1);
});
