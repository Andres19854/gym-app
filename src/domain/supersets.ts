type Groupable = { supersetGroup?: string };

export function moveItem<T>(items: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (index < 0 || index >= items.length || j < 0 || j >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[j]] = [copy[j], copy[index]];
  return copy;
}

/** Quita el grupo a los elementos que no están junto a otro del mismo grupo. */
export function normalizeSupersets<T extends Groupable>(items: T[]): T[] {
  return items.map((item, i) => {
    if (!item.supersetGroup) return item;
    const linked =
      items[i - 1]?.supersetGroup === item.supersetGroup || items[i + 1]?.supersetGroup === item.supersetGroup;
    return linked ? item : { ...item, supersetGroup: undefined };
  });
}

export function isLinkedWithNext(items: Groupable[], index: number): boolean {
  const group = items[index]?.supersetGroup;
  return !!group && items[index + 1]?.supersetGroup === group;
}

/** Enlaza el elemento `index` con el siguiente en una superserie, o los separa si ya estaban enlazados. */
export function toggleSupersetWithNext<T extends Groupable>(items: T[], index: number, makeId: () => string): T[] {
  if (index < 0 || index >= items.length - 1) return items;
  const copy = items.map((i) => ({ ...i }));
  const current = copy[index];
  const next = copy[index + 1];

  if (isLinkedWithNext(copy, index)) {
    const oldGroup = current.supersetGroup;
    const newGroup = makeId();
    for (let i = index + 1; i < copy.length && copy[i].supersetGroup === oldGroup; i++) copy[i].supersetGroup = newGroup;
  } else {
    const group = current.supersetGroup ?? makeId();
    const nextOldGroup = next.supersetGroup;
    current.supersetGroup = group;
    next.supersetGroup = group;
    if (nextOldGroup) {
      for (let i = index + 2; i < copy.length && copy[i].supersetGroup === nextOldGroup; i++) copy[i].supersetGroup = group;
    }
  }
  return normalizeSupersets(copy);
}

/** Segundos de descanso tras completar una serie de `exerciseId`; null si toca encadenar con el siguiente de la superserie. */
export function restAfterCompleting(
  items: (Groupable & { exerciseId: string; restSec: number })[],
  exerciseId: string,
): number | null {
  const i = items.findIndex((x) => x.exerciseId === exerciseId);
  if (i === -1 || isLinkedWithNext(items, i)) return null;
  return items[i].restSec;
}
