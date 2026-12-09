import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useShouldShowWelcome } from '../../db/onboarding';

/**
 * Envuelve la pantalla de inicio: si la app no se ha usado nunca, lleva a la bienvenida.
 * Con cualquier entreno (también uno en curso) o rutina, o con la bienvenida ya vista, pinta la pantalla tal cual.
 */
export function FirstRunGate({ children }: { children: ReactNode }) {
  const show = useShouldShowWelcome();
  if (show === undefined) return null;
  return show ? <Navigate to="/welcome" replace /> : <>{children}</>;
}
