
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
    id: 'S1234567',
    nombre: 'Olivia Wilson',
    primer_nombre: 'Olivia',
    apellido: 'Wilson',
    url_avatar: 'https://placehold.co/200x250.png',
    grado: 11,
    nivel: 'Secundaria',
    fecha_matricula: '2025-07-16',
    correo: '',
    telefono: '',
    direccion: '',
    nombre_tutor: '',
    contacto_tutor: '',
    fecha_nacimiento: '',
    genero: 'femenino',
  };
  
  const currentYear = new Date().getFullYear();

  return (
    <div
      style={{ backgroundColor: colors.background }}
      className="w-[500px] h-[300px] rounded-2xl shadow-xl overflow-hidden relative font-sans flex flex-col"
    >
      {/* Header Shapes */}
      <div 
        style={{ backgroundColor: colors.primary }}
        className="h-[70px] flex items-center px-6 relative"
      >
        <div className="flex items-center gap-3 z-10">
          {logo && (
            <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center p-1">
              <Image src={logo} alt="Logo Institucional" width={36} height={36} className="object-contain" />
            </div>
          )}
          <span className="text-white font-bold text-sm tracking-wider uppercase leading-tight">
            LOGO<br/>INSTITUCIONAL
          </span>
        </div>
      </div>
      <div 
        className="absolute top-0 right-0 w-[240px] h-[90px]"
        style={{ 
          backgroundColor: colors.secondary,
          clipPath: 'path("M 240 0 H 0 C 50 20, 100 80, 240 70 V 0 Z")',
        }}
      />
      
      {/* Dot Pattern */}
      <div 
        className="absolute top-20 left-6 w-36 h-48 z-0"
        style={{ 
            backgroundImage: `radial-gradient(${colors.primary} 1px, transparent 1px)`,
            backgroundSize: '10px 10px',
            opacity: 0.15
        }}
      />

      {/* Main Content */}
      <div className="flex-1 px-6 py-2 flex gap-5 items-center z-10">
        {/* Photo */}
        <div className="w-[130px] h-[170px] rounded-lg overflow-hidden border-4 border-white shadow-md flex-shrink-0 -mt-10 bg-gray-200 flex items-center justify-center">
          <Image
            src={studentData.url_avatar || 'https://placehold.co/200x250.png'}
            alt={studentData.nombre}
            data-ai-hint="student photo"
            width={130}
            height={170}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Info */}
        <div className="flex-1 -mt-4">
          <h2 style={{ color: colors.text }} className="font-bold text-xl tracking-wider">CARNÉ DE ESTUDIANTE</h2>
          <div className="mt-4 space-y-2 text-[13px] grid grid-cols-[max-content,max-content,1fr] items-center gap-x-2" style={{ color: colors.text }}>
              <span className="font-semibold text-right">Nombre</span>        <span>:</span> <span>{studentData.nombre}</span>
              <span className="font-semibold text-right">ID estudiante</span> <span>:</span> <span>{studentData.id}</span>
              <span className="font-semibold text-right">Grado/año</span>     <span>:</span> <span>{studentData.grado ? `${studentData.grado} / ${currentYear}`: 'N/A'}</span>
              <span className="font-semibold text-right">Emitido el</span>      <span>:</span> <span>{format(new Date(), "MMM dd, yyyy", { locale: es })}</span>
          </div>
          <div className="mt-4">
            <Barcode color={colors.text} />
          </div>
        </div>
      </div>
      
      {/* Footer Shape */}
      <div 
        className="absolute -bottom-1 left-0 w-full h-[60px]"
        style={{ 
          backgroundColor: colors.secondary,
          clipPath: 'path("M 0 60 H 500 C 400 40, 200 60, 0 10 V 60 Z")',
        }}
      />
    </div>
  );
}
