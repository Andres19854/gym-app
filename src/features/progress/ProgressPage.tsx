import { EmptyState } from '../../components/Feedback';

export function ProgressPage() {
  return (
    <>
      <header className="page-header">
        <h1>Progreso</h1>
      </header>
      <EmptyState icon="chart" title="Muy pronto">
        <p>El historial, el calendario, los récords y las gráficas llegan en la fase 2.</p>
      </EmptyState>
    </>
  );
}
