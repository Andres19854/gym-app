export function nextRoutineId(routines: { id: string; order: number }[], lastRoutineId?: string): string | undefined {
  const sorted = [...routines].sort((a, b) => a.order - b.order);
  if (sorted.length === 0) return undefined;
  const i = sorted.findIndex((r) => r.id === lastRoutineId);
  return i === -1 ? sorted[0].id : sorted[(i + 1) % sorted.length].id;
}

export function startOfWeek(ts: number): number {
  const d = new Date(ts);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysSinceMonday);
  return d.getTime();
}

function previousWeek(weekStart: number): number {
  const d = new Date(weekStart);
  d.setDate(d.getDate() - 7);
  return d.getTime();
}

/** Semanas consecutivas (lunes a domingo) con al menos un entreno. La semana en curso sin entrenos no rompe la racha. */
export function weekStreak(workoutStarts: number[], now: number): number {
  const weeks = new Set(workoutStarts.map(startOfWeek));
  let week = startOfWeek(now);
  if (!weeks.has(week)) week = previousWeek(week);
  let count = 0;
  while (weeks.has(week)) {
    count++;
    week = previousWeek(week);
  }
  return count;
}

/** La racha más larga de semanas consecutivas (lunes a domingo) con al menos un entreno. */
export function longestWeekStreak(workoutStarts: number[]): number {
  const weeks = [...new Set(workoutStarts.map(startOfWeek))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | undefined;
  for (const week of weeks) {
    run = prev !== undefined && previousWeek(week) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = week;
  }
  return best;
}

export function trainedDaysThisWeek(workoutStarts: number[], now: number): number {
  const week = startOfWeek(now);
  return new Set(workoutStarts.filter((t) => startOfWeek(t) === week).map((t) => new Date(t).toDateString())).size;
}

export const BACKUP_REMINDER_DAYS = 30;

export function needsBackupReminder(lastBackupAt: number | undefined, now: number, finishedWorkouts: number): boolean {
  if (finishedWorkouts === 0) return false;
  if (lastBackupAt === undefined) return finishedWorkouts >= 3;
  return now - lastBackupAt > BACKUP_REMINDER_DAYS * 86_400_000;
}
