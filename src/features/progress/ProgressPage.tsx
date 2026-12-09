import { useSearchParams } from 'react-router-dom';
import { CalendarView } from './CalendarView';
import { ExerciseList } from './ExerciseList';
import { HistoryList } from './HistoryList';
import { VolumeView } from './VolumeView';
import { SegmentedControl } from '../../components/SegmentedControl';

export type ProgressView = 'historial' | 'calendario' | 'ejercicios' | 'volumen';
export const PROGRESS_VIEWS: { id: ProgressView; label: string }[] = [
  { id: 'historial', label: 'Historial' },
  { id: 'calendario', label: 'Calendario' },
  { id: 'ejercicios', label: 'Ejercicios' },
  { id: 'volumen', label: 'Volumen' },
];

export function ProgressPage() {
  const [params, setParams] = useSearchParams();
  const view = PROGRESS_VIEWS.find((v) => v.id === params.get('vista'))?.id ?? 'historial';
  return (
    <>
      <header className="page-header">
        <h1>Progreso</h1>
      </header>
      <SegmentedControl legend="Sección de progreso" options={PROGRESS_VIEWS} value={view} onChange={(v) => setParams({ vista: v }, { replace: true })} />
      {view === 'historial' && <HistoryList />}
      {view === 'calendario' && <CalendarView />}
      {view === 'ejercicios' && <ExerciseList />}
      {view === 'volumen' && <VolumeView />}
    </>
  );
}
