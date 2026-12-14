import { z } from 'zod';
import type { SectionLevel } from '@/lib/academico';

export const modularCode = z.string().trim().max(15).regex(/^\d*$/, 'Ingrese solo dígitos.');

export const sameModularCode = (primary?: string | null, secondary?: string | null) =>
  Boolean(primary && secondary && primary === secondary);

export interface SchoolModularCodes {
  codigo_modular_primaria: string | null;
  codigo_modular_secundaria: string | null;
}

export function modularCodeLabels(codes: SchoolModularCodes, scope: SectionLevel | 'todos' | 'docentes') {
  const labels: string[] = [];
  if ((scope === 'primaria' || scope === 'todos') && codes.codigo_modular_primaria) {
    labels.push(`Código modular (primaria): ${codes.codigo_modular_primaria}`);
  }
  if ((scope === 'secundaria' || scope === 'todos') && codes.codigo_modular_secundaria) {
    labels.push(`Código modular (secundaria): ${codes.codigo_modular_secundaria}`);
  }
  return labels;
}
