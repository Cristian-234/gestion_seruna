import assert from 'node:assert/strict';
import { weeklyScheduleGrid } from '../src/lib/weekly-schedule-grid';
import type { WeeklyClass } from '../src/lib/school-schedule';

function block(id: number, dia: number, hora_inicio: string, hora_fin: string): WeeklyClass {
  return { id, dia, hora_inicio, hora_fin, curso: 'Clase de prueba', nivel: 'primaria', grado: 2, seccion: 'A', docente: null };
}

const double = block(1, 1, '08:00', '09:20');
const first = block(2, 2, '08:00', '08:40');
const second = block(3, 2, '08:40', '09:20');
const weekend = block(4, 6, '10:00', '10:40');
const grid = weeklyScheduleGrid([second, weekend, double, first]);
assert.deepEqual(grid.days.map(({ day }) => day), [1, 2, 3, 4, 5, 6]);
assert.deepEqual(grid.rows.map(({ start, end }) => [start, end]),
  [['08:00', '08:40'], ['08:40', '09:20'], ['09:20', '10:00'], ['10:00', '10:40']]);
assert.deepEqual(grid.rows[0].cells[0], { kind: 'class', rowSpan: 2, classes: [double] });
assert.deepEqual(grid.rows[1].cells[0], { kind: 'covered' });
assert.deepEqual(grid.rows[1].cells[1], { kind: 'class', rowSpan: 1, classes: [second] });
assert(grid.rows[2].cells.every(({ kind }) => kind === 'empty'));
assert.deepEqual(grid.rows[3].cells[5], { kind: 'class', rowSpan: 1, classes: [weekend] });
assert.equal(weeklyScheduleGrid([double]).days.length, 5);

const conflict = block(5, 1, '08:30', '09:40');
assert.deepEqual(weeklyScheduleGrid([double, conflict]).rows[0].cells[0],
  { kind: 'class', rowSpan: 3, classes: [double, conflict] });
console.log('OK: días en columnas, bloques dobles, horas distintas y consecutivas, huecos y fin de semana.');
