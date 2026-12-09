export type Muscle =
  | 'pecho' | 'espalda' | 'hombros' | 'trapecio' | 'biceps' | 'triceps' | 'antebrazos'
  | 'cuadriceps' | 'isquios' | 'gluteos' | 'aductores' | 'gemelos' | 'abdominales' | 'lumbares';

export const MUSCLES: { id: Muscle; label: string }[] = [
  { id: 'pecho', label: 'Pecho' },
  { id: 'espalda', label: 'Espalda' },
  { id: 'hombros', label: 'Hombros' },
  { id: 'trapecio', label: 'Trapecio' },
  { id: 'biceps', label: 'Bíceps' },
  { id: 'triceps', label: 'Tríceps' },
  { id: 'antebrazos', label: 'Antebrazos' },
  { id: 'cuadriceps', label: 'Cuádriceps' },
  { id: 'isquios', label: 'Isquiotibiales' },
  { id: 'gluteos', label: 'Glúteos' },
  { id: 'aductores', label: 'Aductores' },
  { id: 'gemelos', label: 'Gemelos' },
  { id: 'abdominales', label: 'Abdominales' },
  { id: 'lumbares', label: 'Lumbares' },
];
export const muscleLabel = (m: Muscle): string => MUSCLES.find((x) => x.id === m)?.label ?? m;

export type Equipment = 'barra' | 'mancuerna' | 'maquina' | 'polea' | 'peso_corporal' | 'kettlebell' | 'otro';
export const EQUIPMENT: { id: Equipment; label: string }[] = [
  { id: 'barra', label: 'Barra' },
  { id: 'mancuerna', label: 'Mancuernas' },
  { id: 'maquina', label: 'Máquina' },
  { id: 'polea', label: 'Polea' },
  { id: 'peso_corporal', label: 'Peso corporal' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'otro', label: 'Otro' },
];
export const equipmentLabel = (e: Equipment): string => EQUIPMENT.find((x) => x.id === e)?.label ?? e;

export type SetType = 'normal' | 'warmup' | 'dropset' | 'failure';
export const SET_TYPES: { id: SetType; short: string; label: string }[] = [
  { id: 'normal', short: '', label: 'Normal' },
  { id: 'warmup', short: 'C', label: 'Calentamiento' },
  { id: 'dropset', short: 'D', label: 'Dropset' },
  { id: 'failure', short: 'F', label: 'Al fallo' },
];

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  isCustom: boolean;
  archived: boolean;
  notes?: string;
}

export interface RoutineExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  incrementKg: number;
  supersetGroup?: string;
  targetWeightKg?: number;
}

export interface Routine {
  id: string;
  name: string;
  order: number;
  createdAt: number;
  updatedAt: number;
  exercises: RoutineExercise[];
}

/** Copia de la configuración del ejercicio en la rutina, congelada al empezar el entreno. */
export interface WorkoutExercise {
  exerciseId: string;
  repMin: number;
  repMax: number;
  restSec: number;
  incrementKg: number;
  supersetGroup?: string;
  note?: string;
}

export interface Workout {
  id: string;
  routineId?: string;
  name: string;
  startedAt: number;
  endedAt?: number;
  status: 'in_progress' | 'finished';
  notes?: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutSet {
  id: string;
  workoutId: string;
  exerciseId: string;
  index: number;
  weightKg: number;
  reps: number;
  type: SetType;
  rpe?: number;
  completed: boolean;
  completedAt?: number;
}

export type MeasurementKey = 'cintura' | 'pecho' | 'brazo' | 'muslo' | 'cadera' | 'cuello' | 'gemelo';

export interface BodyLog {
  id: string;
  date: number;
  weightKg?: number;
  bodyFatPct?: number;
  measurements?: Partial<Record<MeasurementKey, number>>;
}

export interface ProgressPhoto {
  id: string;
  date: number;
  pose: 'frente' | 'lado' | 'espalda';
  blob: Blob;
}

export interface Settings {
  id: 'settings';
  unit: 'kg' | 'lb';
  defaultRestSec: number;
  defaultIncrementKg: number;
  barKg: number;
  availablePlatesKg: number[];
  vibration: boolean;
  lastBackupAt?: number;
  /** Se pone a `true` al saltar o terminar la bienvenida. */
  onboardingDone?: boolean;
  /** Consejos de primera vez que ya se han cerrado. */
  tipsDismissed?: TipId[];
}

/** Consejos de primera vez: entreno en curso y resumen del entreno. */
export type TipId = 'workout' | 'summary';
