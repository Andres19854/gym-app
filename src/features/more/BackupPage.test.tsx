import { fireEvent, screen, waitFor } from '@testing-library/react';
import { BackupPage } from './BackupPage';
import { exportBackup } from '../../db/backup';
import { db } from '../../db/db';
import { getSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderBackup = () => renderAt('/more/backup', { '/more/backup': <BackupPage /> });
const jsonFile = (content: string) => new File([content], 'copia.json', { type: 'application/json' });

test('exportar descarga un archivo y guarda la fecha', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:copia');
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const { user } = renderBackup();
  expect(await screen.findByText('Última copia: nunca')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Exportar sin fotos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Copia exportada');
  expect(click).toHaveBeenCalled();
  expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
});

test('importar valida, resume y reemplaza los datos', async () => {
  await createRoutineWith('Pecho', []);
  const backup = await exportBackup(false);
  await resetAndSeed();
  const { user } = renderBackup();
  fireEvent.change(await screen.findByLabelText('Archivo de copia'), { target: { files: [jsonFile(JSON.stringify(backup))] } });
  expect(await screen.findByText(/contiene 0 entrenos, 1 rutinas/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reemplazar mis datos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Datos restaurados correctamente.');
  expect(await db.routines.count()).toBe(1);
});

test('un archivo no válido muestra el error', async () => {
  renderBackup();
  const input = await screen.findByLabelText('Archivo de copia');
  fireEvent.change(input, { target: { files: [jsonFile('{"app":"otra"}')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('El archivo no es una copia de seguridad de esta app');
  fireEvent.change(input, { target: { files: [jsonFile('esto no es json')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo leer el archivo');
});

test('un fallo inesperado al importar muestra un mensaje claro y no deja estado obsoleto', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const backup = await exportBackup(false);
  const { user } = renderBackup();
  fireEvent.change(await screen.findByLabelText('Archivo de copia'), { target: { files: [jsonFile(JSON.stringify(backup))] } });
  const bulkPut = vi.spyOn(db.sets, 'bulkPut').mockRejectedValue(new Error('InvalidCharacterError boom'));
  await user.click(await screen.findByRole('button', { name: 'Reemplazar mis datos' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo importar la copia. Tus datos no se han modificado.');
  expect(screen.getByRole('alert')).not.toHaveTextContent('boom');
  bulkPut.mockRestore();
  // Reintento correcto: el aviso anterior desaparece.
  await user.click(screen.getByRole('button', { name: 'Reemplazar mis datos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Datos restaurados correctamente.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  spy.mockRestore();
});

test('un fallo inesperado al exportar muestra un mensaje claro', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const tx = vi.spyOn(db, 'transaction').mockRejectedValue(new Error('boom'));
  const { user } = renderBackup();
  await user.click(await screen.findByRole('button', { name: 'Exportar sin fotos' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo exportar la copia.');
  tx.mockRestore();
  spy.mockRestore();
});

describe('compartir (móvil)', () => {
  afterEach(() => {
    delete (navigator as Partial<Navigator>).canShare;
    delete (navigator as Partial<Navigator>).share;
  });
  const stubShare = (share: () => Promise<void>) => {
    const fns = { canShare: vi.fn(() => true), share: vi.fn(share) };
    Object.defineProperty(navigator, 'canShare', { value: fns.canShare, configurable: true });
    Object.defineProperty(navigator, 'share', { value: fns.share, configurable: true });
    return fns;
  };

  test('si se puede compartir, usa la hoja de compartir y guarda la fecha al terminar', async () => {
    const { share } = stubShare(() => Promise.resolve());
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { user } = renderBackup();
    await user.click(await screen.findByRole('button', { name: 'Exportar sin fotos' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Copia exportada');
    expect(share).toHaveBeenCalledTimes(1);
    const arg = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(arg.files?.[0].type).toBe('application/json');
    expect(arg.files?.[0].name).toMatch(/^gym-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(click).not.toHaveBeenCalled();
    expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
  });

  test('cancelar la hoja de compartir no marca la copia ni muestra error', async () => {
    const { share } = stubShare(() => Promise.reject(new DOMException('cancelado', 'AbortError')));
    const { user } = renderBackup();
    await user.click(await screen.findByRole('button', { name: 'Exportar sin fotos' }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Exportar sin fotos' })).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect((await getSettings()).lastBackupAt).toBeUndefined();
  });

  test('si la hoja de compartir caduca (NotAllowedError) ofrece "Guardar copia" con un gesto nuevo', async () => {
    const err = Object.assign(new Error('gesto caducado'), { name: 'NotAllowedError' });
    const { share } = stubShare(() => Promise.resolve());
    share.mockRejectedValueOnce(err);
    const { user } = renderBackup();
    await user.click(await screen.findByRole('button', { name: 'Exportar sin fotos' }));
    expect(await screen.findByRole('status')).toHaveTextContent('La copia está lista.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect((await getSettings()).lastBackupAt).toBeUndefined();
    await user.click(screen.getByRole('button', { name: 'Guardar copia' }));
    expect(await screen.findByText(/Copia exportada/)).toBeInTheDocument();
    expect(share).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Guardar copia' })).not.toBeInTheDocument();
    expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
  });
});
