import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { Workbook } from 'exceljs';
import { makeRosterExcel, makeRosterPdf } from '../src/lib/teacher-roster-files';
import type { RosterStudent } from '../src/lib/teacher-roster';
import { filterRoster, rosterExportRows, rosterPage } from '../src/lib/teacher-roster-view';

async function main() {
  const students: RosterStudent[] = Array.from({ length: 21 }, (_, i) => ({
    id: 1000 + i,
    dni: String(i + 1).padStart(8, '0'),
    nombre: i === 20 ? 'Zapata Prueba' : `${String.fromCharCode(65 + i)}rce Álvarez`,
    id_grado_seccion: i === 20 ? 2 : 1,
    nivel: 'primaria',
    grado: 4,
    seccion: i === 20 ? 'B' : 'A',
  }));
  const matching = filterRoster(students, 1, 'alvarez', 'desc');
  assert.equal(matching.length, 20);
  assert.equal(matching[0].nombre, 'Trce Álvarez');
  assert.equal(filterRoster(students, 1, '', 'asc')[0].nombre, 'Arce Álvarez');
  assert.deepEqual(filterRoster(students, 1, '1000', 'asc'), []);
  const first = rosterPage(matching, 1);
  const second = rosterPage(matching, 2);
  assert.deepEqual([first.start, first.rows.length, second.start, second.rows.length, second.pageCount], [0, 10, 10, 10, 2]);
  assert.equal(rosterPage(matching.slice(0, 11), 2).rows.length, 1);
  assert.equal(rosterPage(matching.slice(0, 4), 2).page, 1);

  const expected = rosterExportRows(matching);
  const book = new Workbook();
  await book.xlsx.load(await makeRosterExcel(2026, matching));
  const sheet = book.getWorksheet('Estudiantes')!;
  assert.equal(sheet.rowCount, 23);
  assert.deepEqual(sheet.getRow(3).values, [, 'N.º', 'Estudiante', 'DNI', 'Grado y sección']);
  assert.deepEqual(Array.from({ length: 20 }, (_, i) =>
    [1, 2, 3, 4].map((col) => sheet.getRow(i + 4).getCell(col).value)), expected);
  assert.deepEqual(expected[19], [20, 'Arce Álvarez', '00000001', 'Primaria · 4.° A']);
  assert.equal(sheet.getCell('C23').numFmt, '@');
  const pdf = Buffer.from(makeRosterPdf(2026, matching));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(pdf.toString('latin1'), /\/Count 1/);
  const content = [...pdf.toString('latin1').matchAll(/\/Filter \/FlateDecode\s*>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map(([, bytes]) => inflateSync(Buffer.from(bytes, 'latin1')).toString('latin1')).join('\n');
  assert.match(content, /\(DNI\) Tj/);
  assert.deepEqual([...content.matchAll(/\((\d{8})\) Tj/g)].map(([, dni]) => dni), matching.map((student) => student.dni));
  const largerPdf = Buffer.from(makeRosterPdf(2026, [...matching, ...matching, ...matching]));
  assert.match(largerPdf.toString('latin1'), /\/Count [2-9]/);
  console.log('OK: paginación, filas filtradas y ordenadas, DNI con ceros iniciales en PDF y Excel, PDF multipágina.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
