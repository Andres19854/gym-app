import type { RoutineExercise } from '../db/types';

export type TemplateExercise = Pick<RoutineExercise, 'exerciseId' | 'sets' | 'repMin' | 'repMax' | 'restSec' | 'incrementKg'>;

export interface TemplateRoutine {
  name: string;
  exercises: TemplateExercise[];
}

export interface RoutineTemplate {
  id: 'full-body-3' | 'torso-pierna-4' | 'push-pull-legs';
  name: string;
  /** Una línea: para quién es y cuántos días por semana. */
  description: string;
  /** La que se propone a quien empieza: se destaca como primera opción. */
  recommended?: boolean;
  routines: TemplateRoutine[];
}

/** Ejercicios de pierna con barra: los únicos que suben de 5 en 5 kg. */
export const LOWER_BODY_BARBELL_IDS: readonly string[] = ['sentadilla', 'peso-muerto', 'peso-muerto-rumano', 'hip-thrust'];

/** Regla única del incremento: 5 kg en los ejercicios de pierna con barra y 2,5 kg en todos los demás. */
export const templateIncrementKg = (exerciseId: string): number => (LOWER_BODY_BARBELL_IDS.includes(exerciseId) ? 5 : 2.5);

// ex(id, series, repMin, repMax, descanso en s); el incremento sale de la regla
const ex = (exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number): TemplateExercise => ({
  exerciseId,
  sets,
  repMin,
  repMax,
  restSec,
  incrementKg: templateIncrementKg(exerciseId),
});

/** Plantillas de inicio. Solo usan ejercicios de la biblioteca precargada (ids de `src/db/exercises-seed.ts`). */
export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    id: 'full-body-3',
    name: 'Full body 3 días',
    description: 'Para empezar: 3 días por semana, todo el cuerpo cada día, alternando A y B.',
    recommended: true,
    routines: [
      {
        name: 'Full body A',
        exercises: [
          ex('prensa', 3, 10, 12, 120),
          ex('press-banca', 3, 8, 10, 120),
          ex('remo-polea-baja', 3, 10, 12, 90),
          ex('press-hombro-mancuernas', 3, 10, 12, 90),
          ex('curl-femoral-tumbado', 3, 10, 12, 90),
          ex('crunch-polea', 3, 12, 15, 60),
        ],
      },
      {
        name: 'Full body B',
        exercises: [
          ex('sentadilla-goblet', 3, 10, 12, 90),
          ex('jalon-pecho', 3, 10, 12, 90),
          ex('press-inclinado-mancuernas', 3, 10, 12, 90),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('extension-cuerda', 3, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'torso-pierna-4',
    name: 'Torso / Pierna (4 días)',
    description: 'Si ya entrenas con constancia: 4 días por semana, torso y pierna por turnos.',
    routines: [
      {
        name: 'Torso A',
        exercises: [
          ex('press-banca', 4, 6, 8, 150),
          ex('remo-barra', 4, 6, 8, 150),
          ex('press-hombro-mancuernas', 3, 8, 10, 90),
          ex('jalon-pecho', 3, 8, 12, 90),
          ex('curl-mancuernas', 3, 10, 12, 60),
          ex('extension-cuerda', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Pierna A',
        exercises: [
          ex('sentadilla', 4, 6, 8, 180),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('prensa', 3, 10, 12, 120),
          ex('curl-femoral-sentado', 3, 10, 12, 90),
          ex('gemelos-pie', 4, 10, 15, 60),
          ex('crunch-polea', 3, 12, 15, 60),
        ],
      },
      {
        name: 'Torso B',
        exercises: [
          ex('press-inclinado-mancuernas', 4, 8, 10, 120),
          ex('remo-polea-baja', 4, 8, 10, 120),
          ex('press-militar', 3, 6, 8, 150),
          ex('jalon-estrecho', 3, 10, 12, 90),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('curl-martillo', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Pierna B',
        exercises: [
          ex('peso-muerto', 3, 5, 8, 180),
          ex('sentadilla-bulgara', 3, 8, 10, 90),
          ex('hip-thrust', 3, 8, 12, 120),
          ex('extension-cuadriceps', 3, 10, 15, 60),
          ex('gemelos-sentado', 3, 12, 15, 60),
          ex('crunch-maquina', 3, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: 'Empuje, tirón y pierna: 3 días por semana, o 6 si repites la vuelta.',
    routines: [
      {
        name: 'Empuje',
        exercises: [
          ex('press-banca', 4, 6, 8, 150),
          ex('press-hombro-mancuernas', 3, 8, 10, 120),
          ex('press-inclinado-mancuernas', 3, 8, 12, 90),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('extension-cuerda', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Tirón',
        exercises: [
          ex('jalon-pecho', 4, 8, 10, 120),
          ex('remo-barra', 3, 6, 8, 150),
          ex('remo-polea-baja', 3, 10, 12, 90),
          ex('face-pull', 3, 12, 15, 60),
          ex('curl-barra-z', 3, 8, 12, 60),
        ],
      },
      {
        name: 'Pierna',
        exercises: [
          ex('sentadilla', 4, 6, 8, 180),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('prensa', 3, 10, 12, 120),
          ex('curl-femoral-tumbado', 3, 10, 12, 90),
          ex('gemelos-pie', 4, 10, 15, 60),
        ],
      },
    ],
  },
];
