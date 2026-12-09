import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useSearchParams } from 'react-router-dom';
import { BackButton } from '../../components/BackButton';
import { BlobImage } from '../../components/BlobImage';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { getPhotos } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { daysBetween } from '../../domain/body';
import { formatDate } from '../../domain/format';
import { defaultComparison, describeGap, poseLabel } from '../../domain/photos';

const PHOTOS = '/body?vista=fotos';
const optionLabel = (p: ProgressPhoto) => `${formatDate(p.date)} · ${poseLabel(p.pose)}`;

export function ComparePhotosPage() {
  const photos = useLiveQuery(getPhotos, []);
  const [params, setParams] = useSearchParams();
  if (!photos) return null;

  const header = (
    <header className="page-header detail-header">
      <BackButton fallback={PHOTOS} />
      <h1>Comparar fotos</h1>
    </header>
  );
  const pair = defaultComparison(photos, params.get('despues') ?? undefined);
  if (!pair) {
    return (
      <>
        {header}
        <EmptyState icon="camera" title="Necesitas al menos dos fotos">
          <p>Hazte otra foto con la misma postura y la misma luz dentro de unas semanas y compáralas aquí.</p>
          <Link className="btn btn-primary btn-lg" to={PHOTOS}>
            <Icon name="camera" size={18} />
            Ir a Fotos
          </Link>
        </EmptyState>
      </>
    );
  }

  const byId = new Map(photos.map((p) => [p.id, p]));
  const before = byId.get(params.get('antes') ?? '') ?? byId.get(pair.beforeId)!;
  const after = byId.get(pair.afterId)!;
  const choose = (antes: string, despues: string) => setParams({ antes, despues }, { replace: true });
  const shown: [string, ProgressPhoto][] = [
    ['Antes', before],
    ['Después', after],
  ];

  return (
    <>
      {header}
      <div className="stack compare-pickers">
        <label className="field mb-0">
          Antes
          <select className="select" value={before.id} onChange={(e) => choose(e.target.value, after.id)}>
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="field mb-0">
          Después
          <select className="select" value={after.id} onChange={(e) => choose(before.id, e.target.value)}>
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="compare">
        {shown.map(([title, p]) => (
          <figure key={title}>
            <BlobImage id={p.id} blob={p.blob} alt={`${title}: foto de ${poseLabel(p.pose).toLowerCase()} del ${formatDate(p.date)}`} className="compare-img" />
            <figcaption>
              <strong>{title}</strong> · {formatDate(p.date)}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="muted small">{describeGap(daysBetween(before.date, after.date))}</p>
      <Hint>Compara fotos con la misma postura y la misma luz: así los cambios se notan de verdad.</Hint>
    </>
  );
}
