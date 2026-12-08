export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

export function isValidWeight(kg: number): boolean {
  return Number.isFinite(kg) && kg >= 0 && kg <= 1000;
}

export function isValidReps(reps: number): boolean {
  return Number.isInteger(reps) && reps >= 0 && reps <= 100;
}

export function isValidRpe(rpe: number): boolean {
  return rpe >= 6 && rpe <= 10 && Math.round(rpe * 2) === rpe * 2;
}
