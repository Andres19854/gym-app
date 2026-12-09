import { searchHelp, type HelpEntry } from './help';

const entries: HelpEntry[] = [
  { id: 'volumen', kind: 'term', title: 'Volumen', body: ['Peso por repeticiones de las series de trabajo.'] },
  { id: 'rpe', kind: 'term', title: 'RPE', body: ['Cuánto te ha costado una serie.'], keywords: 'esfuerzo percibido' },
  { id: 'serie-trabajo', kind: 'term', title: 'Serie de trabajo y calentamiento', body: ['Las series ligeras no cuentan.'] },
  { id: 'empezar', kind: 'howto', title: 'Cómo empezar un entreno', body: [], steps: ['Toca «Empezar».'] },
];
const ids = (list: HelpEntry[]) => list.map((e) => e.id);

test('sin búsqueda devuelve todas en su orden', () => {
  expect(ids(searchHelp(entries, ''))).toEqual(['volumen', 'rpe', 'serie-trabajo', 'empezar']);
  expect(ids(searchHelp(entries, '   '))).toEqual(['volumen', 'rpe', 'serie-trabajo', 'empezar']);
});

test('ignora mayúsculas y tildes y busca en texto, pasos y sinónimos', () => {
  expect(ids(searchHelp(entries, 'ESFUERZO'))).toEqual(['rpe']);
  expect(ids(searchHelp(entries, 'como empezar'))).toEqual(['empezar']);
  expect(ids(searchHelp(entries, 'toca'))).toEqual(['empezar']);
  expect(ids(searchHelp(entries, 'calentamiento'))).toEqual(['serie-trabajo']);
  expect(searchHelp(entries, 'zzz')).toEqual([]);
});

test('todas las palabras tienen que aparecer y las coincidencias en el título van primero', () => {
  expect(ids(searchHelp(entries, 'serie trabajo'))).toEqual(['serie-trabajo', 'volumen']);
  expect(ids(searchHelp(entries, 'serie costado'))).toEqual(['rpe']);
});
