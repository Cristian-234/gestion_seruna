import { areaLevels } from '@/lib/academico';
import type { RosterSection, RosterStudent } from '@/lib/teacher-roster';

export const rosterPageSize = 10;
export const rosterColumns = ['N.º', 'Estudiante', 'DNI', 'Grado y sección'];
export type RosterOrder = 'asc' | 'desc';

export const sectionLabel = ({ nivel, grado, seccion }: RosterSection) => `${areaLevels[nivel]} · ${grado}.° ${seccion}`;
const normalize = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const names = new Intl.Collator('es', { sensitivity: 'base' });

export function filterRoster(students: RosterStudent[], section: number | undefined, search: string, order: RosterOrder) {
  const term = normalize(search);
  return students.filter((student) =>
    (section === undefined || student.id_grado_seccion === section) && normalize(student.nombre).includes(term))
    .sort((a, b) => (order === 'asc' ? 1 : -1) * names.compare(a.nombre, b.nombre) || a.id - b.id);
}

export function rosterPage(students: RosterStudent[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(students.length / rosterPageSize));
  const page = Math.min(Math.max(requestedPage, 1), pageCount);
  const start = (page - 1) * rosterPageSize;
  return { page, pageCount, start, rows: students.slice(start, start + rosterPageSize) };
}

export function rosterExportRows(students: RosterStudent[]) {
  return students.map((student, index) => [index + 1, student.nombre, student.dni, sectionLabel(student)]);
}
