import { isLinkedWithNext, moveItem, normalizeSupersets, restAfterCompleting, toggleSupersetWithNext } from './supersets';

type Item = { exerciseId: string; restSec: number; supersetGroup?: string };
const item = (exerciseId: string, supersetGroup?: string, restSec = 90): Item => ({ exerciseId, restSec, supersetGroup });
const groups = (items: Item[]) => items.map((i) => i.supersetGroup ?? '-');
const ids = () => {
  let n = 0;
  return () => `g${++n}`;
};

test('moveItem intercambia con el vecino y respeta los extremos', () => {
  expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
  expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
});

test('enlazar el primero con el segundo', () => {
  expect(groups(toggleSupersetWithNext([item('a'), item('b'), item('c')], 0, ids()))).toEqual(['g1', 'g1', '-']);
});

test('enlazar el segundo con el tercero amplía la superserie', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c')];
  expect(groups(toggleSupersetWithNext(linked, 1, ids()))).toEqual(['x', 'x', 'x']);
});

test('separar el primero de una superserie de tres', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c', 'x')];
  expect(groups(toggleSupersetWithNext(linked, 0, ids()))).toEqual(['-', 'g1', 'g1']);
});

test('separar el último de una superserie de tres', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c', 'x')];
  expect(groups(toggleSupersetWithNext(linked, 1, ids()))).toEqual(['x', 'x', '-']);
});

test('el último elemento no se puede enlazar con nada', () => {
  const list = [item('a'), item('b')];
  expect(toggleSupersetWithNext(list, 1, ids())).toBe(list);
});

test('normalizeSupersets limpia grupos de un solo elemento', () => {
  expect(groups(normalizeSupersets([item('a', 'x'), item('b'), item('c', 'x')]))).toEqual(['-', '-', '-']);
});

test('isLinkedWithNext', () => {
  const list = [item('a', 'x'), item('b', 'x'), item('c')];
  expect(isLinkedWithNext(list, 0)).toBe(true);
  expect(isLinkedWithNext(list, 1)).toBe(false);
});

test('restAfterCompleting: en superserie solo descansa tras el último ejercicio', () => {
  const list = [item('a', 'x', 90), item('b', 'x', 60), item('c', undefined, 120)];
  expect(restAfterCompleting(list, 'a')).toBeNull();
  expect(restAfterCompleting(list, 'b')).toBe(60);
  expect(restAfterCompleting(list, 'c')).toBe(120);
  expect(restAfterCompleting(list, 'zzz')).toBeNull();
});
