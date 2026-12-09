import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseMenu, type MenuAction } from './ExerciseMenu';
import { unlockRestAudio } from './restAlert';
import { useRestTimerContext } from './RestTimerProvider';
import { ExercisePicker } from '../../components/ExercisePicker';
import { EmptyState, ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Tip } from '../../components/Tip';
import { useNow } from '../../components/useNow';
import { useExerciseMap } from '../../db/exercises';
import { useSettings } from '../../db/settings';
import type { WorkoutSet } from '../../db/types';
import {
  addExerciseToWorkout, addSet, discardWorkout, finishWorkout, getActiveWorkout, getLastSessionSets, getWorkoutSets,
  moveExerciseInWorkout, removeExerciseFromWorkout, removeLastSet, replaceExerciseInWorkout, setExerciseNote,
  toggleSetComplete, toggleWorkoutSuperset, updateSet,
} from '../../db/workouts';
import { formatDuration } from '../../domain/format';
import { applySuggestion, suggestProgression, type Suggestion } from '../../domain/progression';
import { isLinkedWithNext, restAfterCompleting } from '../../domain/supersets';

type PickerState = { mode: 'add' } | { mode: 'replace'; exerciseId: string } | null;

export function ActiveWorkoutPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const workout = useLiveQuery(async () => (await getActiveWorkout()) ?? null, []);
  const workoutId = workout?.id;
  const setsResult = useLiveQuery(async () => ({ workoutId, sets: workoutId ? await getWorkoutSets(workoutId) : [] }), [workoutId]);
  const exerciseKey = workout?.exercises.map((e) => e.exerciseId).join(',') ?? '';
  const previous = useLiveQuery(async () => {
    const result: Record<string, WorkoutSet[]> = {};
    if (!workoutId) return result;
    for (const exerciseId of exerciseKey.split(',').filter(Boolean)) {
      result[exerciseId] = await getLastSessionSets(exerciseId, workoutId);
    }
    return result;
  }, [workoutId, exerciseKey]);
  const timer = useRestTimerContext();
  const now = useNow(1000);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [error, setError] = useState<string | null>(null);
  const hasWorkout = !!workout;

  // Mantiene la pantalla encendida durante el entreno (si el navegador lo permite).
  useEffect(() => {
    if (!hasWorkout || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
    };
  }, [hasWorkout]);

  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <>
        <header className="page-header">
          <h1>Entreno</h1>
        </header>
        <EmptyState icon="dumbbell" title="Sin entreno activo">
          <p>No hay ningún entreno en curso.</p>
          <Link className="btn btn-primary" to="/">
            Ir a Entrenar
          </Link>
        </EmptyState>
      </>
    );
  }

  if (setsResult?.workoutId !== workout.id) return null;
  const sets = setsResult.sets;
  const w = workout;
  const doneCount = sets.filter((s) => s.completed).length;
  const setsOf = (exerciseId: string) => sets.filter((s) => s.exerciseId === exerciseId);
  const nameOf = (exerciseId: string) => exerciseMap?.get(exerciseId)?.name ?? 'Ejercicio';

  function run(action: () => Promise<unknown>) {
    setError(null);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }

  function handleToggle(set: WorkoutSet) {
    unlockRestAudio(); // síncrono, dentro del gesto (iOS bloquea el audio si va tras un await)
    run(async () => {
      const completed = await toggleSetComplete(set.id);
      if (!completed) return;
      const rest = restAfterCompleting(w.exercises, set.exerciseId);
      if (rest) timer.start(rest);
    });
  }

  function handleApplySuggestion(exerciseId: string, suggestion: Suggestion) {
    run(async () => {
      for (const p of applySuggestion(setsOf(exerciseId), suggestion)) await updateSet(p.id, { weightKg: p.weightKg, reps: p.reps });
    });
  }

  function handleMenu(action: MenuAction, exerciseId: string) {
    setMenuFor(null);
    const index = w.exercises.findIndex((e) => e.exerciseId === exerciseId);
    switch (action) {
      case 'note': {
        const note = window.prompt('Nota para este ejercicio', w.exercises[index]?.note ?? '');
        if (note !== null) run(() => setExerciseNote(w.id, exerciseId, note));
        break;
      }
      case 'superset':
        run(() => toggleWorkoutSuperset(w.id, index));
        break;
      case 'up':
        run(() => moveExerciseInWorkout(w.id, exerciseId, -1));
        break;
      case 'down':
        run(() => moveExerciseInWorkout(w.id, exerciseId, 1));
        break;
      case 'replace':
        setPicker({ mode: 'replace', exerciseId });
        break;
      case 'removeSet':
        run(() => removeLastSet(w.id, exerciseId));
        break;
      case 'plates':
        navigate(`/more/plates?kg=${Math.max(0, ...setsOf(exerciseId).map((s) => s.weightKg))}`);
        break;
      case 'remove':
        if (window.confirm(`¿Quitar ${nameOf(exerciseId)} del entreno?`)) run(() => removeExerciseFromWorkout(w.id, exerciseId));
        break;
    }
  }

  async function handleFinish() {
    const all = await getWorkoutSets(w.id);
    const done = all.filter((s) => s.completed).length;
    if (done === 0) {
      if (window.confirm('No has completado ninguna serie. ¿Descartar el entreno?')) {
        await discardWorkout(w.id);
        timer.skip();
        navigate('/');
      }
      return;
    }
    const pending = all.length - done;
    if (pending > 0 && !window.confirm(`Hay ${pending} series sin completar que se descartarán. ¿Terminar el entreno?`)) return;
    await finishWorkout(w.id);
    timer.skip();
    navigate(`/workout/summary/${w.id}`);
  }

  function handleDiscard() {
    if (!window.confirm('¿Descartar este entreno? Se perderán todas sus series.')) return;
    run(async () => {
      await discardWorkout(w.id);
      timer.skip();
      navigate('/');
    });
  }

  function handlePick(exerciseId: string) {
    const p = picker;
    setPicker(null);
    if (!p) return;
    run(() => (p.mode === 'add' ? addExerciseToWorkout(w.id, exerciseId) : replaceExerciseInWorkout(w.id, p.exerciseId, exerciseId)));
  }

  const menuIndex = menuFor ? w.exercises.findIndex((e) => e.exerciseId === menuFor) : -1;

  return (
    <div onClick={unlockRestAudio}>
      <header className="workout-header">
        <div className="workout-header-top">
          <h1>{w.name}</h1>
          <button className="btn btn-primary" onClick={() => run(handleFinish)}>
            <Icon name="check" size={18} />
            Terminar
          </button>
        </div>
        <div className="workout-meta">
          <span className="elapsed" aria-label="Duración">
            <Icon name="clock" size={16} />
            {formatDuration(now - w.startedAt)}
          </span>
          {sets.length > 0 && (
            <>
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${(doneCount / sets.length) * 100}%` }} />
              </span>
              <span className="progress-label">
                {doneCount}/{sets.length} {sets.length === 1 ? 'serie' : 'series'}
              </span>
            </>
          )}
        </div>
      </header>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {w.exercises.length === 0 && (
        <EmptyState icon="dumbbell" title="Entreno vacío">
          <p>Añade tu primer ejercicio para empezar.</p>
          <p className="small">Elige uno de la biblioteca; podrás añadir más cuando quieras.</p>
        </EmptyState>
      )}
      {w.exercises.length > 0 && (
        <Tip id="workout" title="Cómo apuntar una serie">
          Escribe el peso y las repeticiones que has hecho y toca la casilla. El descanso arranca solo y cerrar la app no pierde nada. Desde la próxima vez la fila viene rellena con lo de hoy: si repites, basta con tocarla.
        </Tip>
      )}
      {w.exercises.length > 0 && (
        <details className="help">
          <summary>
            <Icon name="info" size={18} />
            ¿Cómo se apunta una serie?
            <Icon name="chevronDown" size={18} className="help-chevron" />
          </summary>
          <dl>
            <div>
              <dt>Anterior</dt>
              <dd>Lo que hiciste en esa serie la última vez (peso × repeticiones). Úsalo como referencia.</dd>
            </div>
            <div>
              <dt>{settings.unit} y Reps</dt>
              <dd>Escribe el peso que has levantado y cuántas repeticiones has hecho.</dd>
            </div>
            <div>
              <dt>RPE (opcional)</dt>
              <dd>Cuánto te ha costado, de 6 a 10. 10 = no podías hacer ni una más; 8 = te quedaban unas 2.</dd>
            </div>
            <div>
              <dt>Marcar la serie</dt>
              <dd>Toca la casilla de la derecha al terminar: la serie se guarda y empieza el descanso.</dd>
            </div>
            <div>
              <dt>Número de serie</dt>
              <dd>Tócalo para cambiar el tipo: C calentamiento, D dropset (bajas el peso sin descansar), F al fallo.</dd>
            </div>
          </dl>
        </details>
      )}
      {w.exercises.map((entry) => {
        const exercise = exerciseMap?.get(entry.exerciseId);
        const exerciseSets = setsOf(entry.exerciseId);
        const prev = previous?.[entry.exerciseId] ?? [];
        const suggestion =
          exercise && exerciseSets.some((s) => !s.completed)
            ? suggestProgression({
                lastSets: prev,
                repMin: entry.repMin,
                repMax: entry.repMax,
                incrementKg: entry.incrementKg,
                equipment: exercise.equipment,
                barKg: settings.barKg,
                platesKg: settings.availablePlatesKg,
              })
            : null;
        return (
          <ExerciseCard
            key={entry.exerciseId}
            entry={entry}
            name={nameOf(entry.exerciseId)}
            sets={exerciseSets}
            previous={prev}
            suggestion={suggestion}
            unit={settings.unit}
            onSetChange={(setId, patch) => run(() => updateSet(setId, patch))}
            onToggleSet={handleToggle}
            onAddSet={() => run(() => addSet(w.id, entry.exerciseId))}
            onApplySuggestion={() => {
              if (suggestion) handleApplySuggestion(entry.exerciseId, suggestion);
            }}
            onOpenMenu={() => setMenuFor(entry.exerciseId)}
          />
        );
      })}
      <button className={`btn btn-block ${w.exercises.length === 0 ? 'btn-primary btn-lg' : ''}`} onClick={() => setPicker({ mode: 'add' })}>
        + Añadir ejercicio
      </button>
      <button className="btn btn-block btn-ghost btn-danger mt-4" onClick={handleDiscard}>
        Descartar entreno
      </button>
      {menuFor && menuIndex !== -1 && (
        <ExerciseMenu
          title={nameOf(menuFor)}
          canMoveUp={menuIndex > 0}
          canMoveDown={menuIndex < w.exercises.length - 1}
          linkedWithNext={isLinkedWithNext(w.exercises, menuIndex)}
          onAction={(action) => handleMenu(action, menuFor)}
          onClose={() => setMenuFor(null)}
        />
      )}
      {picker && <ExercisePicker excludeIds={w.exercises.map((e) => e.exerciseId)} onPick={handlePick} onClose={() => setPicker(null)} />}
    </div>
  );
}
