export type Unit = 'kg' | 'lb';
export const LB_PER_KG = 2.20462;

function round(n: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function toDisplay(kg: number, unit: Unit): number {
  return unit === 'kg' ? round(kg, 2) : round(kg * LB_PER_KG, 1);
}

export function fromDisplay(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value / LB_PER_KG;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
}

export function formatWeight(kg: number, unit: Unit): string {
  return `${formatNumber(toDisplay(kg, unit))} ${unit}`;
}
