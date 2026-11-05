'use client';

import { useState, useEffect } from 'react';
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { InstitutionalLogo } from "@/components/common/InstitutionalLogo";
import { cn } from "@/lib/utils";

export function LandingNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full supports-[backdrop-filter]:bg-background/80 transition-all duration-300 ease-in-out",
        isScrolled
          ? "border-b border-border/80 bg-background/95 backdrop-blur-md shadow-md"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="container mx-auto px-4 h-20 flex items-center justify-between">
        <InstitutionalLogo size="md" href="/" />

        <nav className="hidden md:flex items-center gap-8 text-sm font-semibold">
          <Link href="/" className="text-foreground hover:text-accent transition-colors duration-200">
            Inicio
          </Link>
          <Link href="/about" className="text-muted-foreground hover:text-accent transition-colors duration-200">
            Nuestra Institución
          </Link>
          <div className="flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            Sedes: Juliaca y Puno
          </div>
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Button asChild className="shadow-md hover:shadow-lg hover:scale-105 transform transition-all duration-300 ease-in-out font-semibold">
            <Link href="/login">Portal del Sistema</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
