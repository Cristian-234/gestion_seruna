import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintGradesButton({ href }: { href?: string }) {
  const icon = <Printer className="mr-2 h-4 w-4" aria-hidden="true" />;
  return href
    ? <Button variant="outline" asChild><a href={href} target="_blank" rel="noopener noreferrer" aria-label="Imprimir notas (abre un PDF en otra pestaña)">
      {icon} Imprimir notas
    </a></Button>
    : <Button variant="outline" type="button" disabled>{icon} Imprimir notas</Button>;
}
