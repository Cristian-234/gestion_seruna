
import { useState, useEffect } from 'react';

export interface Student {
  id: string;
  nombre: string;
  apellido: string;
  url_avatar: string | null;
  correo: string;
  telefono: string | null;
  fecha_matricula: string;
  direccion: string | null;
  nombre_tutor: string | null;
  contacto_tutor: string | null;
  fecha_nacimiento: string | null;
  genero: 'masculino' | 'femenino' | 'otro' | null;
  seccion: string | null;
  departamento: string | null;
  ciudad: string | null;
  correo_tutor: string | null;
  direccion_tutor: string | null;
  fecha_nacimiento_tutor: string | null;
  clase_display?: string;
  nivel?: 'Primaria' | 'Secundaria';
  grado?: number;
}

export interface CreateStudentData {
  identificador: string;
  nombre: string;
  apellido: string;
  padre: string;
  genero: string;
  clase_id: number;
  fecha_nacimiento: string;
  imagen?: string;
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  codigo_postal: string;
  estado: string;
}

export const useStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = async (searchTerm?: string) => {
    setLoading(true);
    setError(null);
    try {
      let url = '/api/estudiantes';
      if (searchTerm) {
        url += `?q=${encodeURIComponent(searchTerm)}`;
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error('Error fetching students');
      const data = await response.json();
      setStudents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return { students, loading, error, fetchStudents };
}; 
