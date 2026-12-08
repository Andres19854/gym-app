import { EmptyState } from '../../components/Feedback';

export function BodyPage() {
  return (
    <>
      <header className="page-header">
        <h1>Cuerpo</h1>
      </header>
      <EmptyState icon="body" title="Muy pronto">
        <p>El peso corporal, las medidas y las fotos de progreso llegan en la fase 3.</p>
      </EmptyState>
    </>
  );
}
