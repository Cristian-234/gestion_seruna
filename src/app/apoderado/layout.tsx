import { PortalShell } from '@/components/layout/PortalShell';

export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell portal="apoderado">{children}</PortalShell>;
}
