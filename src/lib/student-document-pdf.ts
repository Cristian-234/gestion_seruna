import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { enrollmentStates } from '@/lib/enrollment';
import { levelLabels } from '@/lib/academic-reports';
import { documentTitles, peruDate, type DocumentEnrollment, type StudentDocumentKind } from '@/lib/student-documents';
import { initialConfig } from '@/lib/config';
import { modularCodeLabels, type SchoolModularCodes } from '@/lib/school-modular-codes';

export interface DocumentSchool extends SchoolModularCodes {
  ruc: string;
  ugel: string | null;
  direccion: string;
  distrito: string | null;
  nombre_director: string | null;
  fechaEmision: string;
}

export interface DocumentGrade {
  area: string;
  capacidad: string;
  nota: 'AD' | 'A' | 'B' | 'C';
  conclusion_desc: string | null;
}

type Edition = { colegio: DocumentSchool; matricula: DocumentEnrollment; folio: string } & (
  { tipo: 'certificado_matricula' } | { tipo: 'boleta_notas'; bimestre: number; notas: DocumentGrade[] }
);

let crestFile: Promise<Buffer | null> | undefined;
const crest = () => crestFile ??= readFile(join(process.cwd(), 'src', 'recursos', 'insignia_excelencia.png')).catch(() => null);
const ink = '#242329';
const wine = '#682135';
const muted = '#54525b';
const left = 16;
const right = 194;
const width = right - left;

function setFont(pdf: jsPDF, size: number, bold = false, color = ink) {
  pdf.setFont('helvetica', bold ? 'bold' : 'normal');
  pdf.setFontSize(size);
  pdf.setTextColor(color);
}

function lines(pdf: jsPDF, text: string, lineWidth: number): string[] {
  return pdf.splitTextToSize(text, lineWidth);
}

function headerText(pdf: jsPDF, school: DocumentSchool, nivel: DocumentEnrollment['nivel'], logo: Buffer | null) {
  const x = logo ? left + 25 : left;
  const available = right - x;
  setFont(pdf, 13, true, wine);
  const name = lines(pdf, initialConfig.name, available);
  setFont(pdf, 9, false, muted);
  const codes = lines(pdf, [`RUC: ${school.ruc}`, ...modularCodeLabels(school, nivel), school.ugel]
    .filter(Boolean).join(' · '), available);
  const address = lines(pdf, [school.direccion, school.distrito].filter(Boolean).join(' · '), available);
  return { x, name, codes, address, bottom: Math.max(38, 15 + name.length * 5.5 + (codes.length + address.length) * 4 + 4) };
}

function showHeader(pdf: jsPDF, school: DocumentSchool, tipo: StudentDocumentKind, folio: string, logo: Buffer | null, layout: ReturnType<typeof headerText>) {
  if (logo) {
    const { width: w, height: h } = pdf.getImageProperties(logo);
    const scale = Math.min(19 / w, 22 / h);
    pdf.addImage(logo, 'PNG', left, 12, w * scale, h * scale);
  }
  setFont(pdf, 13, true, wine);
  pdf.text(layout.name, layout.x, 16, { lineHeightFactor: 1.17 });
  setFont(pdf, 9, false, muted);
  const metaY = 16 + layout.name.length * 5.5;
  pdf.text(layout.codes, layout.x, metaY, { lineHeightFactor: 1.24 });
  pdf.text(layout.address, layout.x, metaY + layout.codes.length * 4, { lineHeightFactor: 1.24 });
  pdf.setDrawColor(wine);
  pdf.setLineWidth(0.55);
  pdf.line(left, layout.bottom, right, layout.bottom);
  setFont(pdf, 20, true);
  pdf.text(documentTitles[tipo], left, layout.bottom + 11);
  setFont(pdf, 9, false, muted);
  pdf.text(`Folio ${folio} · Emisión: ${peruDate(school.fechaEmision)}`, left, layout.bottom + 17);
}

function studentInfo(pdf: jsPDF, m: DocumentEnrollment, bottom: number, term?: number) {
  let y = bottom + 27;
  setFont(pdf, 11, true);
  const name = lines(pdf, m.nombre, width);
  pdf.text(name, left, y, { lineHeightFactor: 1.23 });
  y += name.length * 5 + 1;
  setFont(pdf, 10, false, muted);
  pdf.text(`Documento: ${m.dni} · Año escolar: ${m.anio}`, left, y);
  y += 5;
  pdf.text(`${levelLabels[m.nivel]} · ${m.grado}° ${m.seccion}${term ? ` · Bimestre ${term}` : ''}`, left, y);
  return y + 6;
}

export async function makeStudentDocument(data: Edition) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title: documentTitles[data.tipo], author: initialConfig.name, subject: data.folio });
  const logo = await crest();
  const layout = headerText(pdf, data.colegio, data.matricula.nivel, logo);
  const header = () => showHeader(pdf, data.colegio, data.tipo, data.folio, logo, layout);
  const m = data.matricula;
  header();
  const start = studentInfo(pdf, m, layout.bottom, data.tipo === 'boleta_notas' ? data.bimestre : undefined);
  if (data.tipo === 'boleta_notas') {
    autoTable(pdf, {
      head: [['Área', 'Capacidad', 'Nota', 'Conclusión descriptiva']],
      body: data.notas.map((n) => [n.area, n.capacidad, n.nota, n.conclusion_desc ?? '']),
      startY: start, margin: { top: start, left, right: left, bottom: 18 },
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, overflow: 'linebreak', valign: 'top' },
      headStyles: { fillColor: [104, 33, 53], textColor: 255 },
      alternateRowStyles: { fillColor: [247, 245, 245] },
      columnStyles: { 0: { cellWidth: 35 }, 1: { cellWidth: 56 }, 2: { cellWidth: 15, halign: 'center' }, 3: { cellWidth: 72 } },
      rowPageBreak: 'avoid',
      willDrawPage: ({ pageNumber }) => { if (pageNumber > 1) { header(); studentInfo(pdf, m, layout.bottom, data.bimestre); } },
    });
  } else {
    setFont(pdf, 11);
    const body = lines(pdf, `Se deja constancia de que el estudiante indicado registra una matrícula en esta institución para el año escolar ${m.anio}, con fecha ${peruDate(m.fecha)}, en ${levelLabels[m.nivel]}, ${m.grado}° grado, sección ${m.seccion}.`, width);
    pdf.text(body, left, start + 6, { lineHeightFactor: 1.45 });
    let y = start + 10 + body.length * 5.7;
    setFont(pdf, 10, true);
    pdf.text(`Estado de la matrícula: ${enrollmentStates[m.estado]}`, left, y);
    if (m.fechaRetiro) {
      y += 6;
      pdf.text(`Fecha de salida: ${peruDate(m.fechaRetiro)}`, left, y);
    }
    setFont(pdf, 10, false, muted);
    pdf.text('La presente constancia refleja el estado registrado a la fecha de emisión.', left, y + 10);
    const signatureY = y + 37;
    pdf.setDrawColor('#aaa5ac');
    pdf.setLineWidth(0.3);
    pdf.line(68, signatureY, 142, signatureY);
    setFont(pdf, 10, true);
    const director = lines(pdf, data.colegio.nombre_director ?? 'Dirección del colegio', 95);
    pdf.text(director, 105, signatureY + 6, { align: 'center' });
    setFont(pdf, 9, false, muted);
    pdf.text('Firma y sello', 105, signatureY + 6 + director.length * 4.3, { align: 'center' });
  }

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    setFont(pdf, 8, false, muted);
    pdf.text(data.tipo === 'boleta_notas' ? 'Documento institucional · No es un certificado de estudios' : 'Documento institucional · Sin firma digital', left, 288);
    pdf.text(`Página ${i} de ${pages}`, right, 288, { align: 'right' });
  }
  return Buffer.from(pdf.output('arraybuffer'));
}
