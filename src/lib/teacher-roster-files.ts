import { Workbook } from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { rosterColumns, rosterExportRows } from '@/lib/teacher-roster-view';
import type { RosterStudent } from '@/lib/teacher-roster';

export type RosterFormat = 'pdf' | 'xlsx';
const title = 'Lista de estudiantes';
const scope = (year: number, count: number) => `Año escolar ${year} · ${count} ${count === 1 ? 'estudiante' : 'estudiantes'}`;

export function makeRosterPdf(year: number, students: RosterStudent[]) {
  const pdf = new jsPDF({ format: 'a4', compress: true });
  pdf.setProperties({ title });
  autoTable(pdf, {
    head: [rosterColumns],
    body: rosterExportRows(students),
    margin: { top: 34, bottom: 16, left: 15, right: 15 },
    headStyles: { fillColor: [104, 33, 53] },
    styles: { overflow: 'linebreak', valign: 'top' },
    columnStyles: { 0: { cellWidth: 13 }, 2: { cellWidth: 44 }, 3: { cellWidth: 44 } },
    rowPageBreak: 'avoid',
    willDrawPage: () => {
      pdf.setFontSize(16);
      pdf.setFont('helvetica', 'bold');
      pdf.text(title, 15, 17);
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text(scope(year, students.length), 15, 24);
    },
    didDrawPage: ({ pageNumber }) => {
      pdf.setFontSize(9);
      pdf.text(`Página ${pageNumber}`, 195, 287, { align: 'right' });
    },
  });
  return pdf.output('arraybuffer');
}

export async function makeRosterExcel(year: number, students: RosterStudent[]) {
  const book = new Workbook();
  book.title = title;
  const sheet = book.addWorksheet('Estudiantes', { views: [{ state: 'frozen', ySplit: 3 }] });
  sheet.columns = [{ width: 8 }, { width: 56 }, { width: 24, style: { numFmt: '@' } }, { width: 28 }];
  sheet.mergeCells(1, 1, 1, rosterColumns.length);
  sheet.mergeCells(2, 1, 2, rosterColumns.length);
  sheet.getCell('A1').value = title;
  sheet.getCell('A1').font = { size: 15, bold: true };
  sheet.getCell('A2').value = scope(year, students.length);
  sheet.addRow(rosterColumns).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF682135' } };
  });
  for (const row of rosterExportRows(students)) sheet.addRow(row);
  sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: sheet.rowCount, column: rosterColumns.length } };
  return book.xlsx.writeBuffer();
}

export async function downloadRoster(format: RosterFormat, year: number, students: RosterStudent[]) {
  const pdf = format === 'pdf';
  const bytes = pdf ? makeRosterPdf(year, students) : await makeRosterExcel(year, students);
  const url = URL.createObjectURL(new Blob([bytes], { type: pdf
    ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `mis-estudiantes-${year}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
