import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BlobImage } from '../../components/BlobImage';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { deletePhoto } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { formatDate } from '../../domain/format';
import { poseLabel } from '../../domain/photos';

export function PhotoSheet({ photo, onClose }: { photo: ProgressPhoto; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const date = formatDate(photo.date);

  function remove() {
    if (!window.confirm('¿Borrar esta foto? No se puede deshacer.')) return;
    deletePhoto(photo.id).then(onClose, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }

  return (
    <Sheet title={`${poseLabel(photo.pose)} · ${date}`} onClose={onClose}>
      <BlobImage id={photo.id} blob={photo.blob} alt={`Foto de ${poseLabel(photo.pose).toLowerCase()} del ${date}`} className="photo-full" />
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="detail-actions">
        <Link className="btn" to={`/body/compare?despues=${photo.id}`}>
          <Icon name="swap" size={18} />
          Comparar
        </Link>
        <button type="button" className="btn btn-danger" onClick={remove}>
          <Icon name="trash" size={18} />
          Borrar
        </button>
      </div>
    </Sheet>
  );
}
