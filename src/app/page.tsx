"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { 
  ArrowRight, 
  GraduationCap, 
  Award, 
  Target, 
  TrendingUp, 
  Users, 
  ShieldCheck, 
  MapPin, 
  Sparkles, 
  BookOpenCheck 
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { LandingShell } from "@/components/layout/LandingShell";
import React, { useState, useEffect, useCallback } from "react";
import Autoplay from "embla-carousel-autoplay";
import type { EmblaCarouselType } from 'embla-carousel';

import portadaImg from "@/recursos/portada_excelencia.jpg";
import carousel1Img from "@/recursos/carousel1.jpg";
import carousel2Img from "@/recursos/carousel2.jpg";
import carousel3Img from "@/recursos/carousel3.jpg";
import insigniaImg from "@/recursos/insignia_excelencia.png";

const features = [
  {
    icon: GraduationCap,
    title: "Colegio y Academia Preuniversitaria",
    description: "Formación de doble impacto: consolidación escolar con alto estándar curricular y preparación preuniversitaria rigurosa para el ingreso a las mejores universidades del país.",
    borderColorClass: "bg-primary",
  },
  {
    icon: Award,
    title: "Cultura de Excelencia y Primeros Puestos",
    description: "Nuestros estudiantes alcanzan el más alto rendimiento académico, respaldados por metodología activa, simulacros continuos y tutoría personalizada.",
    borderColorClass: "bg-accent",
  },
  {
    icon: Target,
    title: "Sedes en Juliaca y Puno",
    description: "Presencia estratégica en la región con sede principal en Juliaca y sede en la ciudad de Puno, brindando infraestructura moderna y ambientes óptimos de estudio.",
    borderColorClass: "bg-primary",
  },
  {
    icon: TrendingUp,
    title: "Gestión Académica Sistematizada",
    description: "Plataforma digital integral para el control de asistencia, seguimiento bimestral de notas, boletas automatizadas y comunicación directa con apoderados.",
    borderColorClass: "bg-accent",
  },
  {
    icon: Users,
    title: "Docentes de Alta Especialización",
    description: "Plana docente con destacada trayectoria escolar y universitaria, comprometida con el desarrollo cognitivo, cívico y ético de cada alumno.",
    borderColorClass: "bg-primary",
  },
  {
    icon: ShieldCheck,
    title: "Innovación y Seguridad Institucional",
    description: "Sistema tecnológico respaldado por la Oficina de Tecnologías de Información, incorporando credenciales digitales, automatización y biometría.",
    borderColorClass: "bg-accent",
  },
];

const carouselImages = [
  { src: carousel1Img, alt: "Ambientes e instalaciones de Excelencia Seruna", hint: "modern campus building" },
  { src: carousel2Img, alt: "Estudiantes en sesiones de trabajo y aprendizaje activo", hint: "students project collaboration" },
  { src: carousel3Img, alt: "Aulas equipadas con tecnología educativa", hint: "classroom technology learning" },
];

export default function RootPage() {
  const [emblaApi, setEmblaApi] = useState<EmblaCarouselType | undefined>();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);

  const autoplayPlugin = React.useMemo(
    () => Autoplay({ delay: 4000, stopOnInteraction: true, stopOnMouseEnter: true }),
    []
  );

  const onInit = useCallback((api: EmblaCarouselType) => {
    setScrollSnaps(api.scrollSnapList());
  }, []);

  const onSelect = useCallback((api: EmblaCarouselType) => {
    setSelectedIndex(api.selectedScrollSnap());
  }, []);

  useEffect(() => {
    if (!emblaApi) return;

    onInit(emblaApi);
    onSelect(emblaApi);
    emblaApi.on("reInit", onInit);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("select", onSelect);

    return () => {
      emblaApi.off("reInit", onInit);
      emblaApi.off("reInit", onSelect);
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, onInit, onSelect]);

  return (
    <LandingShell>
      {/* Hero Section */}
      <section id="home" className="py-10 md:py-16 grid md:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="md:col-span-7 space-y-6 text-center md:text-left animate-fade-in">
          {/* Badge de sede e institución */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-xs sm:text-sm font-semibold text-primary">
            <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
            <span>Excelencia Seruna SRL • Sede Juliaca & Sede Puno</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground leading-[1.15]">
            Formando líderes con{" "}
            <span className="text-primary bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Excelencia Académica
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto md:mx-0 leading-relaxed">
            Sistema Integrado de Gestión Administrativa y Académica del <strong>Colegio y Academia Excelencia Seruna</strong>. 
            Optimizamos la matrícula, el control de asistencias, las calificaciones y la comunicación institucional en tiempo real.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start pt-2">
            <Button size="lg" asChild className="shadow-lg hover:shadow-xl hover:scale-105 transform transition-all duration-300 ease-in-out font-semibold">
              <Link href="/login">
                Ingresar al Sistema <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="shadow-md hover:shadow-lg hover:scale-105 transform transition-all duration-300 ease-in-out border-primary/30">
              <Link href="/about">
                Conocer la Institución
              </Link>
            </Button>
          </div>

          {/* Indicadores institucionales rápidos */}
          <div className="pt-6 grid grid-cols-3 gap-4 border-t border-border/80 max-w-md mx-auto md:mx-0">
            <div>
              <p className="text-2xl font-bold text-primary">2</p>
              <p className="text-xs text-muted-foreground">Sedes Regionales</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-accent">100%</p>
              <p className="text-xs text-muted-foreground">Compromiso Educativo</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">TI</p>
              <p className="text-xs text-muted-foreground">Gestión Digital</p>
            </div>
          </div>
        </div>

        {/* Hero Visual Container con Insignia + Ilustración */}
        <div className="md:col-span-5 relative">
          <div className="relative h-72 sm:h-96 md:h-[440px] rounded-2xl shadow-2xl overflow-hidden group border border-border/60 bg-gradient-to-tr from-primary/20 via-background to-accent/20">
            <Image
              src={portadaImg}
              alt="Estudiantes de Excelencia Seruna en sesión de clases y evaluación"
              fill
              style={{ objectFit: "cover" }}
              className="transition-transform duration-700 group-hover:scale-105"
              priority
              placeholder="blur"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            
            {/* Insignia flotante institucional en esquina */}
            <div className="absolute top-4 right-4 bg-background/90 backdrop-blur-md p-2.5 rounded-xl border border-accent/40 shadow-xl flex items-center gap-3">
              <div className="relative w-11 h-14 shrink-0">
                <Image
                  src={insigniaImg}
                  alt="Escudo Excelencia Seruna"
                  fill
                  style={{ objectFit: "contain" }}
                />
              </div>
              <div className="pr-1 text-left">
                <p className="text-[11px] font-bold text-primary uppercase tracking-wide">Excelencia Seruna</p>
                <p className="text-[10px] text-muted-foreground font-medium">Juliaca • Puno</p>
              </div>
            </div>

            {/* Texto inferior sobre imagen */}
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent drop-shadow">Aulas de Alto Rendimiento</p>
              <p className="text-sm font-medium drop-shadow">Formación académica rigurosa y disciplina para el éxito preuniversitario.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Características y Pilares */}
      <section id="about-features" className="py-12 md:py-20">
        <div className="text-center mb-12 animate-fade-in">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-primary font-bold mb-2">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Nuestros Pilares Institucionales
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            ¿Por qué elegir <span className="text-primary">Excelencia Seruna</span>?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Combinamos exigencia académica, vocación formadora y tecnología de vanguardia para garantizar el éxito escolar y preuniversitario.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, index) => (
            <Card
              key={index}
              className="shadow-md hover:shadow-xl transition-all duration-300 ease-in-out transform hover:-translate-y-1.5 group flex flex-col border border-border/80 bg-card/90 backdrop-blur-sm"
            >
              <div className={`h-1.5 rounded-t-lg ${feature.borderColorClass}`} />
              <CardHeader className="flex-shrink-0 pb-3">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-lg ${feature.borderColorClass === 'bg-primary' ? 'bg-primary/10 text-primary' : 'bg-accent/15 text-accent'} group-hover:scale-110 transition-transform duration-300`}>
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-lg leading-snug">{feature.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="flex-grow pt-1">
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Galería e Instalaciones */}
      <section id="gallery" className="py-12 md:py-20 border-t border-border/60">
        <div className="text-center mb-12 animate-fade-in">
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-accent font-bold mb-2">
            <BookOpenCheck className="h-3.5 w-3.5" />
            Infraestructura y Convivencia
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Vida Institucional en <span className="text-primary">Excelencia Seruna</span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Espacios diseñados para potenciar el talento, la disciplina y el trabajo en equipo de nuestros estudiantes.
          </p>
        </div>

        <div>
          <Carousel
            opts={{
              align: "start",
              loop: true,
              duration: 500,
            }}
            plugins={[autoplayPlugin]}
            setApi={setEmblaApi}
            className="w-full max-w-4xl mx-auto relative"
          >
            <CarouselContent>
              {carouselImages.map((image, index) => (
                <CarouselItem key={index} className="basis-full">
                  <div className="relative h-[360px] md:h-[480px] overflow-hidden group rounded-2xl shadow-xl border border-border">
                    <Image
                      src={image.src}
                      alt={image.alt}
                      fill
                      style={{ objectFit: "cover" }}
                      className="transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 800px"
                      placeholder="blur"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute bottom-6 left-6 right-6 text-white">
                      <p className="text-lg font-bold drop-shadow">{image.alt}</p>
                      <p className="text-xs text-white/80 drop-shadow">Excelencia Seruna • Juliaca y Puno</p>
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious
              variant="ghost"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full bg-black/40 p-0 text-white hover:bg-black/70 transition-colors"
            />
            <CarouselNext
              variant="ghost"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full bg-black/40 p-0 text-white hover:bg-black/70 transition-colors"
            />
          </Carousel>
          
          <div className="flex justify-center gap-2 mt-6">
            {scrollSnaps.map((_, index) => (
              <button
                key={index}
                onClick={() => emblaApi?.scrollTo(index)}
                className={`h-2.5 rounded-full transition-all duration-300 ease-in-out ${index === selectedIndex ? 'w-8 bg-primary' : 'w-2.5 bg-muted hover:bg-muted-foreground/50'}`}
                aria-label={`Ir a la diapositiva ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </section>
    </LandingShell>
  );
}
