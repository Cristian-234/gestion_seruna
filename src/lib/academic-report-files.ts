import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Workbook } from 'exceljs';
import type { ReportCell, ReportKind } from '@/lib/academic-reports';
import { money } from '@/lib/treasury';

export interface ReportDocument {
  tipo: ReportKind;
  titulo: string;
  colegio: string;
  membrete: string;
  periodo: string;
  emitido: string;
  columnas: string[];
  filas: ReportCell[][];
  resumen?: string;
}

const labels: Record<ReportKind, string> = {
  matricula: 'Documento interno · No reemplaza formatos oficiales del SIAGIE',
  calificaciones: 'Documento interno · No reemplaza formatos oficiales del SIAGIE',
  asistencia: 'Documento interno · Solo marcaciones registradas',
  pagos: 'Documento interno · No es un comprobante tributario',
};
const sheetNames: Record<ReportKind, string> = {
  matricula: 'Matricula', calificaciones: 'Calificaciones', asistencia: 'Asistencia', pagos: 'Pagos',
};
const pdfWidths: Record<ReportKind, number[]> = {
  matricula: [24, 76, 45, 35, 28, 34, 27],
  calificaciones: [22, 55, 39, 34, 46, 13, 60],
  asistencia: [26, 62, 46, 29, 29, 20, 31, 26],
  pagos: [22, 45, 34, 42, 32, 39, 19, 20, 16],
};
const sheetWidths: Record<ReportKind, number[]> = {
  matricula: [17, 46, 23, 23, 18, 22, 18],
  calificaciones: [17, 39, 24, 34, 44, 12, 52],
  asistencia: [18, 40, 25, 16, 16, 12, 17, 16],
  pagos: [18, 36, 23, 31, 22, 30, 17, 15, 16],
};

export function makeReportPdf(reporte: ReportDocument) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  pdf.setProperties({ title: reporte.titulo, author: reporte.colegio });
  const teachers = reporte.tipo === 'asistencia' && reporte.columnas.length === 7;
  const widths = teachers ? [26, 86, 32, 32, 23, 36, 34] : pdfWidths[reporte.tipo];
  const body = reporte.tipo === 'pagos' ? reporte.filas.map((row) => row.map((cell, i) => i === 7 ? money(Number(cell)) : cell)) : reporte.filas;
  const start = reporte.resumen ? 53 : 47;
  const bottom = pdf.internal.pageSize.getHeight() - 7;
  autoTable(pdf, {
    head: [reporte.columnas], body,
    startY: start, margin: { top: start, bottom: 14, left: 14, right: 14 },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2, valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: [104, 33, 53], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 245, 245] },
    columnStyles: Object.fromEntries(widths.map((cellWidth, i) => [i,
      { cellWidth, ...(reporte.tipo === 'pagos' && i === 7 ? { halign: 'right' as const } : {}) }])),
    rowPageBreak: 'avoid',
    willDrawPage: () => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      const institution: string[] = pdf.splitTextToSize(reporte.colegio, 263);
      pdf.text(institution, 14, 12);
      const afterName = 12 + (institution.length - 1) * 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      if (reporte.membrete) pdf.text(reporte.membrete, 14, afterName + 5);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.text(reporte.titulo, 14, afterName + 12);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(reporte.periodo, 14, afterName + 18);
      if (reporte.resumen) {
        pdf.setFont('helvetica', 'bold');
        pdf.text(reporte.resumen, 14, afterName + 23);
      }
    },
    didDrawPage: ({ pageNumber }) => {
      pdf.setFontSize(8);
      pdf.setTextColor(75, 75, 75);
      pdf.text(labels[reporte.tipo], 14, bottom);
      pdf.text(`Emisión: ${reporte.emitido} · Página ${pageNumber}`, 283, bottom, { align: 'right' });
    },
  });
  return Buffer.from(pdf.output('arraybuffer'));
}

export async function makeReportExcel(reporte: ReportDocument) {
  const libro = new Workbook();
  libro.creator = reporte.colegio;
  libro.title = reporte.titulo;
  const headerRow = reporte.resumen ? 6 : 5;
  const hoja = libro.addWorksheet(sheetNames[reporte.tipo], {
    views: [{ state: 'frozen', ySplit: headerRow }],
  });
  const widths = reporte.tipo === 'asistencia' && reporte.columnas.length === 7 ? [18, 40, 16, 16, 12, 17, 16] : sheetWidths[reporte.tipo];
  hoja.columns = widths.map((width) => ({ width }));
  const lastCol = reporte.columnas.length;
  [reporte.colegio, reporte.titulo, reporte.periodo, [reporte.membrete, labels[reporte.tipo], reporte.emitido].filter(Boolean).join(' · '),
    ...(reporte.resumen ? [reporte.resumen] : [])].forEach((line, i) => {
    const row = i + 1;
    hoja.mergeCells(row, 1, row, lastCol);
    const cell = hoja.getCell(row, 1);
    cell.value = line;
    cell.font = { name: 'Calibri', bold: i <= 1 || i === 4, size: i === 1 ? 15 : 11, color: { argb: 'FF552139' } };
    hoja.getRow(row).height = i === 1 ? 24 : 18;
  });
  const header = hoja.addRow(reporte.columnas);
  header.height = 21;
  header.eachCell((cell) => {
    cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF682135' } };
    cell.alignment = { vertical: 'middle' };
  });
  for (const values of reporte.filas) {
    const row = hoja.addRow(values);
    row.alignment = { vertical: 'top' };
    row.getCell(1).numFmt = '@';
    if (reporte.tipo === 'calificaciones') row.getCell(7).alignment = { wrapText: true, vertical: 'top' };
    if (reporte.tipo === 'pagos') row.getCell(8).numFmt = '"S/ "#,##0.00';
    if (row.number % 2 === 0) row.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5F5' } };
    });
  }
  hoja.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: hoja.rowCount, column: lastCol } };
  return Buffer.from(await libro.xlsx.writeBuffer());
}
