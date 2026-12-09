import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ComparePhotosPage } from './ComparePhotosPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });

beforeEach(async () => {
  await resetAndSeed();
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:foto-${++n}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

function CompareWithLocation() {
  const location = useLocation();
  return (
    <>
      <ComparePhotosPage />
      <p data-testid="location">{location.pathname + location.search}</p>
    </>
  );
}

const renderCompare = (path = '/body/compare') => renderAt(path, { '/body/compare': <CompareWithLocation /> });

async function addThree() {
  await db.photos.bulkAdd([
    { id: 'f-oct', date: at(2026, 10, 8), pose: 'frente', blob: jpeg },
    { id: 'l-nov', date: at(2026, 11, 8), pose: 'lado', blob: jpeg },
    { id: 'f-dic', date: at(2026, 12, 8), pose: 'frente', blob: jpeg },
  ]);
}

test('por defecto compara la foto más reciente con la más antigua de la misma postura', async () => {
  await addThree();
  renderCompare();
  expect(await screen.findByRole('heading', { level: 1, name: 'Comparar fotos' })).toBeInTheDocument();
  expect(await screen.findByRole('img', { name: 'Antes: foto de frente del jue, 8 oct 2026' })).toBeInTheDocument();
  expect(await screen.findByRole('img', { name: 'Después: foto de frente del mar, 8 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('61 días entre las dos fotos')).toBeInTheDocument();
  expect(screen.getByLabelText('Antes')).toHaveValue('f-oct');
  expect(within(screen.getByLabelText('Después')).getAllByRole('option').map((o) => o.textContent)).toEqual([
    'mar, 8 dic 2026 · Frente',
    'dom, 8 nov 2026 · Lado',
    'jue, 8 oct 2026 · Frente',
  ]);
});

test('respeta la foto pedida en la URL y se puede cambiar cada lado', async () => {
  await addThree();
  const { user } = renderCompare('/body/compare?despues=l-nov');
  expect(await screen.findByRole('img', { name: 'Después: foto de lado del dom, 8 nov 2026' })).toBeInTheDocument();
  expect(screen.getByLabelText('Antes')).toHaveValue('f-oct');
  await user.selectOptions(screen.getByLabelText('Antes'), 'f-dic');
  expect(screen.getByTestId('location')).toHaveTextContent('/body/compare?antes=f-dic&despues=l-nov');
  expect(await screen.findByRole('img', { name: 'Antes: foto de frente del mar, 8 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('30 días entre las dos fotos')).toBeInTheDocument();
});

test('con menos de dos fotos explica qué hacer', async () => {
  await db.photos.add({ id: 'f-oct', date: at(2026, 10, 8), pose: 'frente', blob: jpeg });
  renderCompare();
  expect(await screen.findByRole('heading', { name: 'Necesitas al menos dos fotos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Fotos' })).toHaveAttribute('href', '/body?vista=fotos');
});
