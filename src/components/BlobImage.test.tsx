import { render, screen } from '@testing-library/react';
import { BlobImage } from './BlobImage';

test('crea una URL temporal por foto, no la rehace si llega otro Blob de la misma foto y la revoca al cambiar o desmontarse', async () => {
  let n = 0;
  const create = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:prueba-${++n}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const first = new Blob(['a'], { type: 'image/jpeg' });

  const { rerender, unmount } = render(<BlobImage id="f1" blob={first} alt="Foto de frente" />);
  expect(await screen.findByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-1');
  expect(create).toHaveBeenCalledWith(first);

  // la consulta en vivo devuelve un Blob nuevo de la misma foto: se reutiliza la URL
  rerender(<BlobImage id="f1" blob={new Blob(['a'], { type: 'image/jpeg' })} alt="Foto de frente" />);
  expect(screen.getByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-1');
  expect(create).toHaveBeenCalledTimes(1);

  const second = new Blob(['b'], { type: 'image/jpeg' });
  rerender(<BlobImage id="f2" blob={second} alt="Foto de frente" />);
  expect(await screen.findByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-2');
  expect(create).toHaveBeenLastCalledWith(second);
  expect(revoke).toHaveBeenCalledWith('blob:prueba-1');

  unmount();
  expect(revoke).toHaveBeenCalledWith('blob:prueba-2');
  expect(revoke).toHaveBeenCalledTimes(2);
});

test('en las cuadrículas la imagen se carga y decodifica sin bloquear', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:prueba');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  render(<BlobImage id="f1" blob={new Blob(['a'])} alt="Miniatura" loading="lazy" />);
  const img = await screen.findByRole('img', { name: 'Miniatura' });
  expect(img).toHaveAttribute('loading', 'lazy');
  expect(img).toHaveAttribute('decoding', 'async');
});
