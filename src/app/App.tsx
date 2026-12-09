import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './ErrorBoundary';
import { RestTimerProvider } from '../features/workout/RestTimerProvider';
import { BottomNav } from './BottomNav';
import { StartPage } from '../features/workout/StartPage';
import { RoutinesPage } from '../features/routines/RoutinesPage';
import { RoutineEditorPage } from '../features/routines/RoutineEditorPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { WorkoutDetailPage } from '../features/progress/WorkoutDetailPage';
import { BodyPage } from '../features/body/BodyPage';
import { ComparePhotosPage } from '../features/body/ComparePhotosPage';
import { MorePage } from '../features/more/MorePage';
import { ActiveWorkoutPage } from '../features/workout/ActiveWorkoutPage';
import { SummaryPage } from '../features/workout/SummaryPage';
import { LibraryPage } from '../features/more/LibraryPage';
import { PlatesPage } from '../features/more/PlatesPage';
import { SettingsPage } from '../features/more/SettingsPage';
import { BackupPage } from '../features/more/BackupPage';
import { FirstRunGate } from '../features/onboarding/FirstRunGate';
import { useShouldShowWelcome } from '../db/onboarding';

// Pantallas poco frecuentes: chunks aparte para que el principal no pase de 500 kB.
const HelpPage = lazy(() => import('../features/help/HelpPage').then((m) => ({ default: m.HelpPage })));
const WelcomePage = lazy(() => import('../features/onboarding/WelcomePage').then((m) => ({ default: m.WelcomePage })));
const TemplatesPage = lazy(() => import('../features/routines/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
// Recharts solo se descarga al abrir el progreso de un ejercicio (chunk aparte, precacheado por el service worker).
const ExerciseProgressPage = lazy(() => import('../features/progress/ExerciseProgressPage').then((m) => ({ default: m.ExerciseProgressPage })));

export function AppRoutes() {
  const location = useLocation();
  // En `/` no se pinta la barra mientras la puerta decide (undefined) ni cuando ya va a redirigir a la bienvenida (true,
  // incluida la carga de su chunk): evita un parpadeo en el primer arranque.
  const hideNav = useShouldShowWelcome() !== false && location.pathname === '/';
  return (
    <div className="app">
      <main className="app-main">
        <RestTimerProvider>
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={null}>
            <Routes>
              <Route
                path="/"
                element={
                  <FirstRunGate>
                    <StartPage />
                  </FirstRunGate>
                }
              />
              <Route path="/welcome" element={<WelcomePage />} />
              <Route path="/routines" element={<RoutinesPage />} />
              <Route path="/routines/templates" element={<TemplatesPage />} />
              <Route path="/routines/:id" element={<RoutineEditorPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/progress/workout/:id" element={<WorkoutDetailPage />} />
              <Route
                path="/progress/exercise/:id"
                element={
                  <Suspense fallback={null}>
                    <ExerciseProgressPage />
                  </Suspense>
                }
              />
              <Route path="/body" element={<BodyPage />} />
              <Route path="/body/compare" element={<ComparePhotosPage />} />
              <Route path="/more" element={<MorePage />} />
              <Route path="/more/library" element={<LibraryPage />} />
              <Route path="/more/plates" element={<PlatesPage />} />
              <Route path="/more/settings" element={<SettingsPage />} />
              <Route path="/more/backup" element={<BackupPage />} />
              <Route path="/more/help" element={<HelpPage />} />
              <Route path="/workout" element={<ActiveWorkoutPage />} />
              <Route path="/workout/summary/:id" element={<SummaryPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </ErrorBoundary>
        </RestTimerProvider>
      </main>
      {/* La bienvenida ocupa la pantalla entera: sin pestañas, para que «Saltar» sea la única salida */}
      {location.pathname !== '/welcome' && !hideNav && <BottomNav />}
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
