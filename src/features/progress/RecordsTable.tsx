import { RECORD_REPS, type ExerciseRecords } from '../../domain/stats';
import { formatWeight, type Unit } from '../../domain/units';

export function RecordsTable({ records, unit }: { records: ExerciseRecords; unit: Unit }) {
  const show = (kg: number | null) => (kg === null ? '—' : formatWeight(kg, unit));
  const rows: [string, number | null][] = [
    ['1RM estimado', records.best1RM],
    ...RECORD_REPS.map((r): [string, number | null] => [r === 1 ? 'Mejor peso a 1 rep' : `Mejor peso a ${r} reps`, records.bestWeightForReps[r]]),
    ['Más volumen en una sesión', records.bestSessionVolume],
  ];
  return (
    <table className="records-table">
      <caption className="visually-hidden">Récords</caption>
      <tbody>
        {rows.map(([label, kg]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{show(kg)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
