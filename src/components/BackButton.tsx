import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';

/**
 * Vuelve a la pantalla de la que se vino. Si se entró directamente (primera entrada del historial de la app,
 * `location.key === 'default'`), va a `fallback` sin dejar la pantalla actual en el historial.
 */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key === 'default') navigate(fallback, { replace: true });
    else navigate(-1);
  };
}

export function BackButton({ fallback, label = 'Volver' }: { fallback: string; label?: string }) {
  const goBack = useGoBack(fallback);
  return (
    <button className="btn btn-ghost btn-icon back-button" aria-label={label} onClick={goBack}>
      <Icon name="chevronLeft" size={24} />
    </button>
  );
}
