
'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import type { Student } from '@/hooks/useStudents';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface StudentIdCardProps {
  student: Student | null;
  logo: string | null;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
  };
}

const Barcode = ({ color }: { color: string }) => {
  const [bars, setBars] = useState<{ x: number; width: number }[]>([]);

  useEffect(() => {
    // Generate random bars only on the client-side after initial render
    const generatedBars = [...Array(35)].map((_, i) => ({
      x: i * 6 + (Math.random() - 0.5) * 2,
      width: Math.random() * 2.5 + 1.5,
    }));
    setBars(generatedBars);
  }, []); // Empty dependency array ensures this runs only once on mount

  return (
    <svg height="30" width="220" viewBox="0 0 220 30">
      {bars.length > 0 ? (
        bars.map((bar, i) => (
          <rect
            key={i}
            x={bar.x}
            y="0"
            width={bar.width}
            height="30"
            fill={color}
          />
        ))
      ) : (
        // Render a placeholder or nothing during SSR and initial render
        <rect x="0" y="0" width="220" height="30" fill="transparent" />
      )}
    </svg>
  );
};


export function StudentIdCard({ student, logo, colors }: StudentIdCardProps) {
  const studentData = student || {
    id: '1234567',
    nombre: 'Olivia Wilson',
    primer_nombre: 'Olivia',
    apellido: 'Wilson',
    url_avatar: 'https://placehold.co/200x250.png',
    grado: 11,
    nivel: 'Secundaria',
    fecha_matricula: '2024-01-15',
    correo: '',
    telefono: '',
    direccion: '',
    nombre_tutor: '',
    contacto_tutor: '',
    fecha_nacimiento: '',
    genero: 'femenino',
  };

  return (
    <div
      style={{ backgroundColor: colors.background }}
      className="w-[500px] h-[300px] rounded-2xl shadow-xl overflow-hidden relative font-sans flex flex-col"
    >
      {/* Header */}
      <div 
        style={{ backgroundColor: colors.primary }}
        className="h-16 flex items-center px-6 relative"
      >
        <div className="flex items-center gap-3 z-10">
          {logo && (
            <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center p-1">
              <Image src={logo} alt="Logo Institucional" width={36} height={36} className="object-contain" />
            </div>
          )}
          <span className="text-white font-bold text-base tracking-wider uppercase">LOGO<br/>institucional</span>
        </div>
        <div 
          className="absolute -top-1 right-0 w-48 h-20"
          style={{ 
            backgroundColor: colors.secondary,
            clipPath: 'path("m 0,0 c 25,-10 50,20 90,10 l 100,0 v 80 h -190 z")',
          }}
        />
      </div>
      
      {/* Decorative dot pattern */}
      <div 
        className="absolute top-16 left-0 w-1/3 h-2/3"
        style={{ 
            backgroundImage: `radial-gradient(${colors.secondary} 1px, transparent 1px)`,
            backgroundSize: '10px 10px',
            maskImage: 'radial-gradient(ellipse at left, white 20%, transparent 70%)'
        }}
      />

      {/* Body */}
      <div className="flex-1 px-6 py-4 flex gap-5 items-center z-10">
        {/* Photo */}
        <div className="w-32 h-40 rounded-lg overflow-hidden border-4 border-white shadow-md flex-shrink-0 ml-2 bg-white flex items-center justify-center">
          <Image
            src={studentData.url_avatar || 'https://placehold.co/200x250.png'}
            alt={studentData.nombre}
            data-ai-hint="student photo"
            width={128}
            height={160}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Info */}
        <div className="flex-1 -mt-2">
          <h2 style={{ color: colors.text }} className="font-bold text-2xl tracking-wide">CARNÉ DE ESTUDIANTE</h2>
          <div className="mt-2 space-y-1 text-sm grid grid-cols-[max-content,max-content,1fr] gap-x-2" style={{ color: colors.text }}>
              <span className="w-24 font-medium">Nombre</span>        <span>:</span> <span>{studentData.nombre}</span>
              <span className="w-24 font-medium">ID estudiante</span> <span>:</span> <span>{studentData.id}</span>
              <span className="w-24 font-medium">Grado/año</span>     <span>:</span> <span>{studentData.grado ? `${studentData.grado} / ${new Date().getFullYear()}`: 'N/A'}</span>
              <span className="w-24 font-medium">Emitido el</span>      <span>:</span> <span>{format(new Date(), "MMM dd, yyyy", { locale: es })}</span>
          </div>
          <div className="mt-3">
            <Barcode color={colors.text} />
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <div 
        className="absolute -bottom-1 left-0 w-full h-16"
        style={{ 
          backgroundColor: colors.primary,
          clipPath: 'path("m 0,80 l 0,-50 c 150,25 350,-25 500,10 l 0,40 z")',
        }}
      >
        <div 
          className="absolute w-full h-full"
          style={{ 
            backgroundColor: colors.secondary,
            clipPath: 'path("m 0,80 l 0,-60 c 150,20 350,-30 500,15 l 0,45 z")',
          }}
        />
      </div>
    </div>
  );
}

