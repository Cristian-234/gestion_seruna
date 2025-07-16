




import { useState, useCallback, useEffect } from 'react';

export interface Student {
  id: string;
  nombre: string;
  primer_nombre: string;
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
  id_clase?: string | null;
  estado?: 'Activo' | 'Inactivo';
}

export interface CreateStudentData {
  nombre: string;
  primer_nombre: string;
  apellido: string;
  url_avatar?: string | null;
  correo: string;
  telefono?: string | null;
  fecha_matricula: string;
  direccion?: string | null;
  id_clase?: string | null;
  nombre_tutor?: string | null;
  contacto_tutor?: string | null;
  fecha_nacimiento?: string | null;
  genero?: 'masculino' | 'femenino' | 'otro';
  seccion?: string | null;
  departamento?: string | null;
  ciudad?: string | null;
  correo_tutor?: string | null;
  direccion_tutor?: string | null;
  fecha_nacimiento_tutor?: string | null;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
}

export interface UpdateStudentData extends Partial<CreateStudentData> {}


export const useStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = useCallback(async (searchTerm?: string, nivel?: string, grado?: string, seccion?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append('q', searchTerm);
      if (nivel) params.append('nivel', nivel);
      if (grado) params.append('grado', grado);
      if (seccion) params.append('seccion', seccion);

      const response = await fetch(`/api/estudiantes?${params.toString()}`);
      if (!response.ok) throw new Error('Error al obtener los estudiantes');
      const data = await response.json();
      setStudents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, []);

  const createStudent = async (studentData: CreateStudentData) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/estudiantes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'No se pudo crear el estudiante');
      }

      const result = await response.json();
      await fetchStudents(); // Refresh the list
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear estudiante');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateStudent = async (id: string, updateData: UpdateStudentData) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/estudiantes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'No se pudo actualizar el estudiante');
      }
      
      const result = await response.json();
      await fetchStudents(); // Refresh the list
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar estudiante');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const deleteStudent = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/estudiantes/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'No se pudo desactivar el estudiante');
      }
      const result = await response.json();
      await fetchStudents(); // Refresh the list
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al desactivar estudiante');
      throw err;
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);


  return { 
    students, 
    loading, 
    error, 
    fetchStudents,
    createStudent,
    updateStudent,
    deleteStudent 
  };
};
