
'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import type { Student } from '@/hooks/useStudents';
import { format } from 'date-fns';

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
    <svg height="40" width="220" viewBox="0 0 220 40">
      {bars.length > 0 ? (
        bars.map((bar, i) => (
          <rect
            key={i}
            x={bar.x}
            y="0"
            width={bar.width}
            height="35"
            fill={color}
          />
        ))
      ) : (
        // Render a placeholder or nothing during SSR and initial render
        <rect x="0" y="0" width="220" height="35" fill="transparent" />
      )}
    </svg>
  );
};


export function StudentIdCard({ student, logo, colors }: StudentIdCardProps) {
  const studentData = student || {
    id: 'S001',
    nombre: 'Nombres Apellidos',
    primer_nombre: 'Nombres',
    apellido: 'Apellidos',
    url_avatar: 'https://placehold.co/200x250.png',
    grado: 1,
    nivel: 'Primaria',
    fecha_matricula: new Date().toISOString(),
    correo: '',
    telefono: '',
    direccion: '',
    nombre_tutor: '',
    contacto_tutor: '',
    fecha_nacimiento: '',
    genero: 'masculino',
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
        <div className="flex items-center gap-3">
          {logo && (
            <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center p-1">
              <Image src={logo} alt="Logo Institucional" width={36} height={36} className="object-contain" />
            </div>
          )}
          <span className="text-white font-bold text-lg tracking-wider">SOFIA EDUCA</span>
        </div>
        <div 
            className="absolute -right-10 -top-8 w-40 h-24 opacity-80"
            style={{ 
              backgroundColor: colors.secondary,
              clipPath: 'path("M 50 0 C 77.61 0 100 22.39 100 50 C 100 77.61 77.61 100 50 100 C 22.39 100 0 77.61 0 50 C 0 22.39 22.39 0 50 0 Z M 120 0 L 120 100 L 20 100")'
            }}
        />
      </div>

      {/* Body */}
      <div className="flex-1 px-6 py-4 flex gap-5 items-center">
        {/* Photo */}
        <div className="w-28 h-36 rounded-lg overflow-hidden border-4 border-white shadow-md flex-shrink-0">
          <Image
            src={studentData.url_avatar || 'https://placehold.co/200x250.png'}
            alt={studentData.nombre}
            data-ai-hint="student photo"
            width={112}
            height={144}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Info */}
        <div className="flex-1">
          <h2 style={{ color: colors.text }} className="font-bold text-xl tracking-wide">CARNÉ DE ESTUDIANTE</h2>
          <div className="mt-2 space-y-1 text-sm" style={{ color: colors.text }}>
            <div className="flex">
              <span className="w-24 font-medium">Nombre</span>
              <span>: {studentData.nombre}</span>
            </div>
            <div className="flex">
              <span className="w-24 font-medium">ID estudiante</span>
              <span>: {studentData.id}</span>
            </div>
            <div className="flex">
              <span className="w-24 font-medium">Grado/año</span>
              <span>: {studentData.grado ? `${studentData.grado}º ${studentData.nivel} / ${new Date().getFullYear()}` : 'N/A'}</span>
            </div>
            <div className="flex">
              <span className="w-24 font-medium">Emitido el</span>
              <span>: {format(new Date(), 'MMM dd, yyyy')}</span>
            </div>
          </div>
          <div className="mt-2">
            <Barcode color={colors.text} />
          </div>
        </div>
      </div>

      {/* Decorative elements */}
      <div 
        className="absolute -left-12 -bottom-16 w-48 h-48 rounded-full opacity-80"
        style={{ backgroundColor: colors.secondary }}
      />
       <div 
        className="absolute -right-8 top-20 w-24 h-24 rounded-full"
        style={{ 
            backgroundImage: 'radial-gradient(circle, hsla(180, 50%, 70%, 0.2) 1px, transparent 1px)',
            backgroundSize: '8px 8px'
        }}
      />
    </div>
  );
}
