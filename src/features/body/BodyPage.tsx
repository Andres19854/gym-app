import { useSearchParams } from 'react-router-dom';
import { MeasurementsView } from './MeasurementsView';
import { PhotosView } from './PhotosView';
import { WeightView } from './WeightView';
import { SegmentedControl } from '../../components/SegmentedControl';

export type BodyView = 'peso' | 'medidas' | 'fotos';
export const BODY_VIEWS: { id: BodyView; label: string }[] = [
  { id: 'peso', label: 'Peso' },
  { id: 'medidas', label: 'Medidas' },
  { id: 'fotos', label: 'Fotos' },
];

export function BodyPage() {
  const [params, setParams] = useSearchParams();
  const view = BODY_VIEWS.find((v) => v.id === params.get('vista'))?.id ?? 'peso';
  return (
    <>
      <header className="page-header">
        <h1>Cuerpo</h1>
      </header>
      <SegmentedControl legend="Sección de cuerpo" options={BODY_VIEWS} value={view} onChange={(v) => setParams({ vista: v }, { replace: true })} />
      {view === 'peso' && <WeightView />}
      {view === 'medidas' && <MeasurementsView />}
      {view === 'fotos' && <PhotosView />}
    </>
  );
}
