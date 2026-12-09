import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TABS } from '../../app/BottomNav';
import { ErrorAlert } from '../../components/Feedback';
import { Icon, type IconName } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { completeWelcome } from '../../db/onboarding';
import { updateSettings, useSettings } from '../../db/settings';
import type { Settings } from '../../db/types';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { TemplateList } from '../routines/TemplateList';

const STEP_COUNT = 3;

const LOOP: { icon: IconName; title: string; text: string }[] = [
  { icon: 'list', title: 'Rutina', text: 'Lo que vas a hacer cada día: ejercicios, series y repeticiones.' },
  { icon: 'dumbbell', title: 'Entrena', text: 'Apunta el peso y las repeticiones de cada serie. El descanso se cuenta solo.' },
  { icon: 'chart', title: 'Progresa', text: 'Récords, gráficas y, la próxima vez, una sugerencia de peso.' },
];

const TAB_TEXT: Record<string, string> = {
  '/': 'Empieza el entreno del día o uno libre, y mira tu semana.',
  '/routines': 'Crea y ordena tus rutinas, o parte de una plantilla.',
  '/progress': 'Historial, calendario, récords y gráficas de cada ejercicio.',
  '/body': 'Tu peso, tus medidas y tus fotos de progreso.',
  '/more': 'Ejercicios, calculadora de discos, ajustes, copia de seguridad y Ayuda.',
};

const UNITS: { id: Settings['unit']; label: string }[] = [
  { id: 'kg', label: 'Kilos (kg)' },
  { id: 'lb', label: 'Libras (lb)' },
];

/** Bienvenida de 3 pasos: el ciclo rutina → entreno → progreso y la unidad, las 5 pestañas y cómo empezar. Siempre se puede saltar. */
export function WelcomePage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Al cambiar de paso, el foco va al título (lectores de pantalla y teclado empiezan arriba).
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  function finish(to: string) {
    setError(null);
    completeWelcome().then(() => navigate(to, { replace: true }), fail);
  }

  async function startFreeWorkout() {
    setBusy(true);
    setError(null);
    try {
      await completeWelcome();
      if (!(await getActiveWorkout())) await startWorkout();
      navigate('/workout', { replace: true });
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  const title = ['Te damos la bienvenida', 'Las 5 pestañas', '¿Cómo empiezas?'][step];

  return (
    <div className="welcome">
      <div className="welcome-top">
        <span className="eyebrow">
          Paso {step + 1} de {STEP_COUNT}
        </span>
        <button className="btn btn-ghost" onClick={() => finish('/')}>
          Saltar
        </button>
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="welcome-title">
        {title}
      </h1>
      {error && <ErrorAlert>{error}</ErrorAlert>}

      {step === 0 && (
        <>
          <p className="lead">Tu cuaderno de gimnasio: planifica, apunta cada serie y mira cómo mejoras. Todo se guarda en este móvil, sin cuentas.</p>
          <ol className="welcome-loop">
            {LOOP.map((l) => (
              <li key={l.title}>
                <span className="tile-icon is-accent" aria-hidden="true">
                  <Icon name={l.icon} size={20} />
                </span>
                <span>
                  <strong className="block">{l.title}</strong>
                  <span className="list-meta">{l.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <h2 className="section-title">¿En qué unidad quieres ver los pesos?</h2>
          <SegmentedControl legend="Unidad de peso" options={UNITS} value={settings.unit} onChange={(unit) => void updateSettings({ unit }).catch(fail)} />
          <p className="muted small">Puedes cambiarla cuando quieras en Más → Ajustes.</p>
        </>
      )}

      {step === 1 && (
        <>
          <p className="lead">Están siempre en la barra de abajo de la pantalla.</p>
          <ul className="list list-group">
            {TABS.map((t) => (
              <li key={t.to} className="list-item welcome-tab">
                <span className="tile-icon" aria-hidden="true">
                  <Icon name={t.icon} size={20} />
                </span>
                <span className="more-link-text">
                  <span className="block list-title">{t.label}</span>
                  <span className="block list-meta">{TAB_TEXT[t.to]}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {step === 2 && (
        <>
          <p className="lead">Elige una plantilla y tendrás tus rutinas listas para entrenar. Podrás cambiarlas cuando quieras.</p>
          {/* Con las rutinas ya creadas la bienvenida no vuelve: se navega aunque falle guardar el ajuste (así reintentar no duplica). */}
          <TemplateList onAdded={() => { const home = () => navigate('/', { replace: true }); return completeWelcome().then(home, home); }} />
          <h2 className="section-title">O sin rutina</h2>
          <button className="btn btn-block" disabled={busy} onClick={() => void startFreeWorkout()}>
            <Icon name="dumbbell" size={18} />
            Entreno libre
          </button>
          <p className="hint mt-4">
            <Icon name="info" size={16} />
            <span>Empieza un entreno vacío y añade los ejercicios sobre la marcha.</span>
          </p>
        </>
      )}

      <div className="welcome-actions">
        {step > 0 && (
          <button className="btn" onClick={() => setStep(step - 1)}>
            <Icon name="chevronLeft" size={18} />
            Atrás
          </button>
        )}
        {step < STEP_COUNT - 1 && (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)}>
            Siguiente
            <Icon name="chevronRight" size={18} />
          </button>
        )}
      </div>
      {step === 0 && (
        <button className="btn btn-ghost btn-block" onClick={() => finish('/more/backup')}>
          ¿Vienes de otro móvil? Restaurar una copia
        </button>
      )}
    </div>
  );
}
