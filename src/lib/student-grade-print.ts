import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { areaLevels, type SectionLevel } from '@/lib/academico';
import type { Mark } from '@/lib/gradebook';

export interface PrintableGrade {
  bimestre: number;
  curso: string;
  capacidad: string;
  nota: NonNullable<Mark['nota']>;
  conclusion_desc: string | null;
}

export function makeStudentGradePrint(data: {
  colegio: string; nombre: string; anio: number; nivel: SectionLevel; grado: number; seccion: string;
  bimestre?: number; codigoModular?: string; notas: PrintableGrade[];
}) {
  const pdf = new jsPDF({ orientation: 'landscape', format: 'a4', unit: 'mm', compress: true });
  const margin = 14;
  const width = pdf.internal.pageSize.getWidth() - 2 * margin;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const title = 'Consulta de notas';
  pdf.setProperties({ title, author: data.colegio });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  const school: string[] = pdf.splitTextToSize(data.colegio, width);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  const student: string[] = pdf.splitTextToSize(`Estudiante: ${data.nombre}`, width);
  const titleY = 15 + school.length * 5;
  const periodY = titleY + 11 + (student.length - 1) * 5;
  const start = periodY + 6;
  const period = data.bimestre ? `Bimestre ${data.bimestre}` : 'Todos los bimestres';
  const columns = [18, 55, 55, 14];
  autoTable(pdf, {
    head: [['Bimestre', 'Curso o área', 'Capacidad', 'Nota', 'Conclusión descriptiva']],
    body: data.notas.map((row) => [row.bimestre, row.curso, row.capacidad, row.nota, row.conclusion_desc ?? '']),
    startY: start, tableWidth: width, margin: { left: margin, right: margin, top: start, bottom: 15 },
    columnStyles: {
      0: { cellWidth: columns[0], halign: 'center' }, 1: { cellWidth: columns[1] },
      2: { cellWidth: columns[2] }, 3: { cellWidth: columns[3], halign: 'center' },
      4: { cellWidth: width - columns.reduce((sum, value) => sum + value, 0) },
    },
    styles: { font: 'helvetica', fontSize: 9, overflow: 'linebreak', valign: 'top', cellPadding: 2 },
    headStyles: { fillColor: [104, 33, 53], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 246, 247] },
    rowPageBreak: 'avoid',
    willDrawPage: () => {
      pdf.setTextColor(28, 27, 28);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(school, margin, 14);
      pdf.setFontSize(16);
      pdf.text(title, margin, titleY);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.text(student, margin, titleY + 6);
      pdf.text([`${areaLevels[data.nivel]} · ${data.grado}° ${data.seccion} · Año ${data.anio} · ${period}`, data.codigoModular]
        .filter(Boolean).join(' · '), margin, periodY);
    },
    didDrawPage: ({ pageNumber }) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(80, 80, 80);
      pdf.text('Consulta informativa · No reemplaza la boleta oficial', margin, pageHeight - 8);
      pdf.text(`Página ${pageNumber}`, margin + width, pageHeight - 8, { align: 'right' });
    },
  });
  return Buffer.from(pdf.output('arraybuffer'));
}
