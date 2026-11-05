'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Facebook, Twitter, Instagram, MapPin } from 'lucide-react';
import { initialConfig } from '@/lib/config';
import { InstitutionalLogo } from '@/components/common/InstitutionalLogo';

export function LandingFooter() {
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const schoolConfig = initialConfig;

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="border-t border-border bg-card/60 py-10 text-muted-foreground backdrop-blur-sm">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left">
            <div className="mb-2">
              <InstitutionalLogo size="sm" href="/" />
            </div>
            <p className="text-xs text-muted-foreground">
              {currentYear !== null ?
                `© ${currentYear} ${schoolConfig.name} SRL. Todos los derechos reservados.` :
                `© ${schoolConfig.name} SRL. Todos los derechos reservados.`
              }
            </p>
            <p className="text-[11px] text-muted-foreground/70 mt-1">
              Desarrollado por la Oficina de Tecnologías de la Información y Sistemas.
            </p>
          </div>

          <div className="text-center text-xs space-y-1">
            <div className="flex items-center justify-center gap-1.5 font-medium text-foreground">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              <span>Sede Principal: Juliaca | Sede Secundaria: Puno</span>
            </div>
            <p className="text-muted-foreground">Región Puno, Perú • PET (GMT-5)</p>
          </div>

          <div className="flex items-center gap-4">
            <Link href={schoolConfig.social.facebook || '#'} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="p-2 rounded-full hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all duration-300">
              <Facebook className="h-5 w-5" />
            </Link>
            <Link href={schoolConfig.social.twitter || '#'} target="_blank" rel="noopener noreferrer" aria-label="Twitter" className="p-2 rounded-full hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all duration-300">
              <Twitter className="h-5 w-5" />
            </Link>
            <Link href={schoolConfig.social.instagram || '#'} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="p-2 rounded-full hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all duration-300">
              <Instagram className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
