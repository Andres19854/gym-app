import Dexie from 'dexie';
import { act, screen, waitFor, within } from '@testing-library/react';
import { compressPhoto, UNREADABLE_PHOTO } from './compressPhoto';
import { PhotosView } from './PhotosView';
import { QUOTA_MESSAGE } from '../../db/body';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

// La compresión usa canvas (no existe en jsdom): se prueba aparte, aquí se finge.
vi.mock('./compressPhoto', async (importOriginal) => ({ ...(await importOriginal<typeof import('./compressPhoto')>()), compressPhoto: vi.fn() }));

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9);
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
const camera = new File(['raw'], 'IMG_0001.HEIC', { type: 'image/heic' });

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.mocked(compressPhoto).mockReset();
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:foto-${++n}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

const renderPhotos = () => renderAt('/body', { '/body': <PhotosView /> });

test('sin fotos explica el siguiente paso; elegir una la comprime y la guarda con la postura y la fecha', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  const { user } = renderPhotos();
  expect(await screen.findByRole('heading', { name: 'Aún no hay fotos' })).toBeInTheDocument();
  expect(screen.getByLabelText('Hacer foto')).toHaveAttribute('capture', 'environment');
  await user.click(screen.getByText('Lado')); // la etiqueta del segmento
  await user.upload(screen.getByLabelText('Elegir de la galería'), camera);
  expect(await screen.findByRole('status')).toHaveTextContent('Foto de lado del mié, 9 dic guardada.');
  expect(compressPhoto).toHaveBeenCalledWith(camera);
  const [photo] = await db.photos.toArray();
  expect(photo).toMatchObject({ date: at(2026, 12, 9), pose: 'lado' });
  expect(await screen.findByRole('button', { name: 'Ver foto de lado del mié, 9 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('Con dos fotos podrás compararlas lado a lado (antes y después).')).toBeInTheDocument();
});

test('mientras se guarda hay una sola región de estado y los botones están ocupados', async () => {
  let finish: (blob: Blob) => void = () => {};
  vi.mocked(compressPhoto).mockReturnValue(new Promise<Blob>((resolve) => (finish = resolve)));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Elegir de la galería'), camera);
  expect(screen.getByRole('status')).toHaveTextContent('Guardando foto…');
  expect(screen.getByText('Hacer foto').closest('label')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByLabelText('Hacer foto')).toBeDisabled();
  await act(async () => finish(jpeg));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Foto de frente del mié, 9 dic guardada.'));
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByText('Hacer foto').closest('label')).toHaveAttribute('aria-busy', 'false');
});

test('si la app se queda abierta de un día para otro, la foto se guarda con la fecha de hoy', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  const { user } = renderPhotos();
  expect(await screen.findByLabelText('Fecha')).toHaveValue('2026-12-09');
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-10');
  await user.upload(screen.getByLabelText('Hacer foto'), camera);
  expect(await screen.findByRole('status')).toHaveTextContent('Foto de frente del jue, 10 dic guardada.');
  expect((await db.photos.toArray())[0].date).toBe(at(2026, 12, 10));
});

test('si la foto no se puede leer lo dice y no guarda nada', async () => {
  vi.mocked(compressPhoto).mockRejectedValue(new Error(UNREADABLE_PHOTO));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Hacer foto'), camera);
  expect(await screen.findByRole('alert')).toHaveTextContent(UNREADABLE_PHOTO);
  expect(await db.photos.count()).toBe(0);
});

test('sin espacio en el móvil muestra un mensaje claro', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  vi.spyOn(db.photos, 'add').mockRejectedValue(new Dexie.QuotaExceededError('lleno'));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Elegir de la galería'), camera);
  expect(await screen.findByRole('alert')).toHaveTextContent(QUOTA_MESSAGE);
});

test('cuadrícula por fecha; abrir una foto, ir a comparar y borrarla liberando su URL', async () => {
  await db.photos.bulkAdd([
    { id: 'f1', date: at(2026, 11, 8), pose: 'frente', blob: jpeg },
    { id: 'l2', date: at(2026, 12, 8), pose: 'lado', blob: jpeg },
    { id: 'f2', date: at(2026, 12, 8), pose: 'frente', blob: jpeg },
  ]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderPhotos();
  const december = await screen.findByRole('region', { name: 'mar, 8 dic 2026' });
  expect(within(december).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
    'Ver foto de frente del mar, 8 dic 2026',
    'Ver foto de lado del mar, 8 dic 2026',
  ]);
  expect(screen.getByRole('region', { name: 'dom, 8 nov 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Comparar fotos' })).toHaveAttribute('href', '/body/compare');
  // con fotos, el comparador y la cuadrícula van antes que el formulario «Nueva foto»
  const form = screen.getByRole('region', { name: 'Nueva foto' });
  expect(december.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // las miniaturas (alt vacío: el nombre lo da el botón) se cargan sin bloquear
  await waitFor(() => expect(december.querySelector('img')).toHaveAttribute('loading', 'lazy'));

  await user.click(screen.getByRole('button', { name: 'Ver foto de frente del dom, 8 nov 2026' }));
  const sheet = screen.getByRole('dialog', { name: 'Frente · dom, 8 nov 2026' });
  const img = await within(sheet).findByRole('img', { name: 'Foto de frente del dom, 8 nov 2026' });
  expect(within(sheet).getByRole('link', { name: 'Comparar' })).toHaveAttribute('href', '/body/compare?despues=f1');

  await user.click(within(sheet).getByRole('button', { name: 'Borrar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await db.photos.get('f1')).toBeUndefined();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(img.getAttribute('src'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'dom, 8 nov 2026' })).toBeNull());
});
