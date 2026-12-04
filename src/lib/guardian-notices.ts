import type { GuardianModule } from '@/lib/guardian-portal';

export interface GuardianNotice {
  id: string;
  modulo: GuardianModule;
  matricula: number | null;
  estudiante: string | null;
  titulo: string;
  fecha: string;
  leida: number;
}

export interface GuardianInbox {
  notificaciones: GuardianNotice[];
  sinLeer: number;
}
