import { useNavigate } from 'react-router-dom';
import { TemplateList } from './TemplateList';
import { BackButton } from '../../components/BackButton';

export function TemplatesPage() {
  const navigate = useNavigate();
  return (
    <>
      <header className="page-header detail-header">
        <BackButton fallback="/routines" />
        <h1>Plantillas</h1>
      </header>
      <p className="lead">
        Rutinas ya pensadas para empezar. Se añaden a tu lista y después puedes cambiar lo que quieras: ejercicios, series, repeticiones o
        descansos.
      </p>
      <TemplateList onAdded={() => navigate('/routines', { replace: true })} />
    </>
  );
}
