import { createContext, useContext, type ReactNode } from 'react';
import { RestTimerBar } from './RestTimerBar';
import { restFinishedAlert } from './restAlert';
import { useRestTimer, type RestTimerState } from './useRestTimer';
import { useSettings } from '../../db/settings';

const RestTimerContext = createContext<RestTimerState | null>(null);

// El descanso vive a nivel de app: sigue y avisa aunque salgas de la pantalla de entreno.
export function RestTimerProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const timer = useRestTimer(() => restFinishedAlert(settings.vibration));
  return (
    <RestTimerContext.Provider value={timer}>
      {children}
      <RestTimerBar timer={timer} />
    </RestTimerContext.Provider>
  );
}

export function useRestTimerContext(): RestTimerState {
  const timer = useContext(RestTimerContext);
  if (!timer) throw new Error('useRestTimerContext debe usarse dentro de RestTimerProvider');
  return timer;
}
