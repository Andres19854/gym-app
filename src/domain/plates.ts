export interface PlateResult {
  perSide: number[];
  achievedKg: number;
  /** totalKg − achievedKg (negativo si el objetivo es menor que la barra). */
  remainderKg: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function calculatePlates(totalKg: number, barKg: number, platesKg: number[]): PlateResult {
  const sorted = [...platesKg].sort((a, b) => b - a);
  let remainingG = Math.round(Math.max(0, (totalKg - barKg) / 2) * 1000);
  const perSide: number[] = [];
  for (const plate of sorted) {
    const g = Math.round(plate * 1000);
    if (g <= 0) continue;
    while (remainingG >= g) {
      perSide.push(plate);
      remainingG -= g;
    }
  }
  const achievedKg = round2(barKg + 2 * perSide.reduce((a, b) => a + b, 0));
  return { perSide, achievedKg, remainderKg: round2(totalKg - achievedKg) };
}
