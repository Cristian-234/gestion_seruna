import Image from 'next/image';
import Link from 'next/link';
import { initialConfig } from '@/lib/config';
import insignia from '@/recursos/insignia_excelencia.png';
import { portals, type Portal } from './portal-navigation';

export function PortalBrand({ portal, sidebar = false, onNavigate }: { portal: Portal; sidebar?: boolean; onNavigate?: () => void }) {
  const label = portals[portal].label;
  return (
    <Link href={`/${portal}/dashboard`} aria-label={`${initialConfig.name}: ${label}`} onClick={onNavigate}
      className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Image src={insignia} alt="" width={28} height={36}
        className="h-9 w-7 shrink-0 object-contain group-data-[collapsible=icon]:w-6" />
      <span className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
        <span className="block text-sm font-semibold">{initialConfig.name}</span>
        <span className={`block text-xs ${sidebar ? 'text-sidebar-foreground/75' : 'text-muted-foreground'}`}>{label}</span>
      </span>
    </Link>
  );
}
