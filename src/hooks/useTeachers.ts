import { useState, useEffect } from 'react';

export interface Teacher {
  id: string;
  primer_nombre: string;
  apellido: string;
  url_avatar: string | null;
  correo: string;
  numero_telefono: string | null;
  direccion: string | null;
  fecha_nacimiento: string | null;
  genero: string | null;
  seccion: string | null;
  materia_relacionada: string | null;
  contacto_referencia: string | null;
  relacion_referencia: string | null;
  estado: 'Activo' | 'Inactivo';
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  clase_display?: string;
}

export type CreateTeacherData = ({ primer_nombre: string; nombre?: string } | { nombre: string; primer_nombre?: string }) & {
  apellido: string;
  correo: string;
  url_avatar?: string;
  numero_telefono?: string;
  telefono?: string;
  direccion?: string;
  fecha_nacimiento?: string;
  genero?: string;
  seccion?: string;
  materia_relacionada?: string;
  contacto_referencia?: string;
  relacion_referencia?: string;
  estado?: 'Activo' | 'Inactivo';
  nivel?: 'Primaria' | 'Secundaria';
  grado?: number;
};

export const useTeachers = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/maestros');
      if (!response.ok) {
        throw new Error('Error al obtener los maestros');
      }
      
      const data = await response.json();
      setTeachers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const createTeacher = async (teacherData: CreateTeacherData) => {
    try {
      setError(null);
      
      const response = await fetch('/api/maestros', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(teacherData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear el maestro');
      }

      const result = await response.json();
      await fetchTeachers();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const updateTeacher = async (id: string, updateData: Partial<CreateTeacherData>) => {
    try {
      setError(null);
      
      const response = await fetch(`/api/maestros/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el maestro');
      }

      const result = await response.json();
      await fetchTeachers();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const deleteTeacher = async (id: string) => {
    try {
      setError(null);
      
      const response = await fetch(`/api/maestros/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar el maestro');
      }

      const result = await response.json();
      await fetchTeachers();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  return {
    teachers,
    loading,
    error,
    fetchTeachers,
    createTeacher,
    updateTeacher,
    deleteTeacher,
  };
}; 
