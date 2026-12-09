import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { compressPhoto } from './compressPhoto';
import { PhotoSheet } from './PhotoSheet';
import { BlobImage } from '../../components/BlobImage';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useToday } from '../../components/useToday';
import { addPhoto, getPhotos } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { formatDayLabel } from '../../domain/body';
import { formatDate } from '../../domain/format';
import { photosByDay, poseLabel, POSES, type Pose } from '../../domain/photos';

/** Cuadrícula por día (del más reciente al más antiguo), con el acceso al comparador encima. */
function PhotoGrid({ photos, onOpen }: { photos: ProgressPhoto[]; onOpen: (id: string) => void }) {
  return (
    <>
      {photos.length >= 2 ? (
        <Link className="btn btn-block" to="/body/compare">
          <Icon name="swap" size={18} />
          Comparar fotos
        </Link>
      ) : (
        <Hint>Con dos fotos podrás compararlas lado a lado (antes y después).</Hint>
      )}
      {photosByDay(photos).map((g) => (
        <section key={g.day} aria-labelledby={`fotos-${g.day}`}>
          <h2 id={`fotos-${g.day}`} className="section-title">
            {formatDate(g.date)}
          </h2>
          <ul className="photo-grid">
            {g.photos.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="photo-thumb"
                  aria-label={`Ver foto de ${poseLabel(p.pose).toLowerCase()} del ${formatDate(p.date)}`}
                  onClick={() => onOpen(p.id)}
                >
                  <BlobImage id={p.id} blob={p.blob} alt="" className="photo-img" loading="lazy" />
                  <span className="photo-pose">{poseLabel(p.pose)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function PhotosView() {
  const today = useToday();
  const [pose, setPose] = useState<Pose>('frente');
  // `null` = hoy: la fecha sigue al reloj aunque la app se quede abierta de un día para otro.
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const photos = useLiveQuery(getPhotos, []);

  async function handleFile(file: File) {
    const photoDay = shownDay;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const blob = await compressPhoto(file);
      await addPhoto({ day: photoDay, pose, blob }, Date.now());
      setSaved(`Foto de ${poseLabel(pose).toLowerCase()} del ${formatDayLabel(photoDay)} guardada.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite elegir la misma foto otra vez
    if (file) void handleFile(file);
  }

  if (!photos) return null;
  const open = photos.find((p) => p.id === openId);

  const form = (
    <section className="card" aria-labelledby="foto-nueva">
      <h2 id="foto-nueva">Nueva foto</h2>
      <SegmentedControl legend="Postura" options={POSES} value={pose} onChange={setPose} />
      <label className="field">
        Fecha
        <input
          className="input"
          type="date"
          value={shownDay}
          max={today}
          onChange={(e) => setDay(e.target.value === '' || e.target.value === today ? null : e.target.value)}
        />
      </label>
      <div className="photo-actions">
        <label className="btn btn-primary file-button" aria-busy={busy}>
          <Icon name="camera" size={18} />
          Hacer foto
          <input className="visually-hidden" type="file" accept="image/*" capture="environment" disabled={busy} onChange={onFile} />
        </label>
        <label className="btn file-button" aria-busy={busy}>
          <Icon name="image" size={18} />
          Elegir de la galería
          <input className="visually-hidden" type="file" accept="image/*" disabled={busy} onChange={onFile} />
        </label>
      </div>
      {/* Una sola región de estado: primero «Guardando foto…» y después la confirmación. */}
      <div role="status">
        {busy && <p className="muted small">Guardando foto…</p>}
        {saved && (
          <p className="notice">
            <Icon name="check" size={18} />
            {saved}
          </p>
        )}
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <Hint>Para comparar bien: misma luz, misma distancia y misma postura. Las fotos se guardan solo en este móvil y se reducen para que ocupen poco.</Hint>
    </section>
  );

  // Con fotos, la cuadrícula va primero y el formulario debajo. El formulario conserva su sitio en el árbol (índice 1),
  // así no se vuelve a montar cuando se guarda la primera foto y su confirmación se sigue anunciando.
  return (
    <>
      {photos.length > 0 && <PhotoGrid photos={photos} onOpen={setOpenId} />}
      {form}
      {photos.length === 0 && (
        <EmptyState icon="camera" title="Aún no hay fotos">
          <p>Hazte la primera de frente con «Hacer foto». Dentro de unas semanas hazte otra igual y compáralas lado a lado.</p>
        </EmptyState>
      )}
      {open && <PhotoSheet photo={open} onClose={() => setOpenId(null)} />}
    </>
  );
}
