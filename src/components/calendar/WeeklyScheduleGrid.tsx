import { areaLevels } from '@/lib/academico';
import type { WeeklyClass } from '@/lib/school-schedule';
import { weeklyScheduleGrid } from '@/lib/weekly-schedule-grid';

const accents = [
  'bg-teal-50 text-teal-950 dark:bg-teal-950 dark:text-teal-50',
  'bg-sky-50 text-sky-950 dark:bg-sky-950 dark:text-sky-50',
  'bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-50',
  'bg-rose-50 text-rose-950 dark:bg-rose-950 dark:text-rose-50',
  'bg-violet-50 text-violet-950 dark:bg-violet-950 dark:text-violet-50',
  'bg-green-50 text-green-950 dark:bg-green-950 dark:text-green-50',
];

export function WeeklyScheduleGrid({ classes, role }: { classes: WeeklyClass[]; role: 'docente' | 'estudiante' }) {
  const { days, rows } = weeklyScheduleGrid(classes);
  const courseColors = new Map([...new Set(classes.map((block) => block.curso))].sort()
    .map((name, index) => [name, accents[index % accents.length]]));
  return <div role="region" aria-label="Cuadrícula del horario semanal" tabIndex={0}
    className="relative w-full min-w-0 overflow-x-auto rounded-md border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <table className="w-full table-fixed border-separate border-spacing-0 text-sm" style={{ minWidth: 98 + days.length * 124 }}>
      <caption className="sr-only">Horario semanal de clases</caption>
      <thead className="bg-muted">
        <tr>
          <th scope="col" className="sticky left-0 z-10 w-[6.125rem] border-b border-r bg-muted px-2 py-3 text-left font-semibold">Hora</th>
          {days.map(({ day, label }) => <th key={day} scope="col"
            className="border-b border-r px-2 py-3 text-center font-semibold last:border-r-0">{label}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ start, end, cells }) => <tr key={start} className="h-11">
          <th scope="row" className="sticky left-0 z-10 whitespace-nowrap border-b border-r bg-background px-2 py-2 text-left text-xs font-medium tabular-nums text-muted-foreground">
            <time dateTime={start}>{start}</time><span aria-hidden="true">–</span><span className="sr-only"> a </span><time dateTime={end}>{end}</time>
          </th>
          {cells.map((cell, index) => {
            const day = days[index].day;
            const divider = index === days.length - 1 ? '' : 'border-r';
            if (cell.kind === 'covered') return null;
            if (cell.kind === 'empty') return <td key={day} className={`border-b bg-muted/20 ${divider}`}>
              <span className="sr-only">Sin clase</span>
            </td>;
            const single = cell.classes.length === 1;
            return <td key={day} rowSpan={cell.rowSpan} className={`border-b align-middle ${divider} ${single ? courseColors.get(cell.classes[0].curso) : 'p-1'}`}>
              {cell.classes.map((block) => <div key={block.id}
                className={`px-2 py-2 leading-snug [overflow-wrap:anywhere] ${single ? '' : `[&:not(:first-child)]:mt-1 ${courseColors.get(block.curso)}`}`}>
                <p className="font-semibold">{block.curso}</p>
                <p className="mt-0.5 text-xs opacity-80">{role === 'docente'
                  ? `${areaLevels[block.nivel]} · ${block.grado}.° ${block.seccion}`
                  : block.docente ?? 'Docente por asignar'}</p>
                <p className="mt-0.5 text-xs tabular-nums opacity-80">
                  <time dateTime={block.hora_inicio}>{block.hora_inicio}</time>–<time dateTime={block.hora_fin}>{block.hora_fin}</time>
                </p>
              </div>)}
            </td>;
          })}
        </tr>)}
      </tbody>
    </table>
  </div>;
}
