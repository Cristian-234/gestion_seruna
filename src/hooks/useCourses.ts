
import { useState, useEffect, useCallback } from 'react';

export interface Course {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  horario: string | null;
  instructor: string | null;
  id_instructor: string | null;
  avatar_instructor: string | null;
  cantidad_estudiantes_matriculados: number;
  capacidad: number;
  departamento: string | null;
  url_plan_estudios: string | null;
  nivel: 'Primaria' | 'Secundaria' | null;
  grado: number | null;
  seccion: string | null; // Added section
  id_clase?: string | null; // This can be deprecated if nivel/grado/seccion are used
  progreso?: number;
}

export interface CreateCourseData {
  codigo: string;
  nombre: string;
  descripcion?: string;
  horario?: string;
  instructor?: string;
  id_instructor?: string;
  avatar_instructor?: string;
  cantidad_estudiantes_matriculados: number;
  capacidad: number;
  departamento?: string;
  url_plan_estudios?: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
}

export interface UpdateCourseData extends Partial<CreateCourseData> {}

export const useCourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cursos');
      if (!response.ok) throw new Error('Error al obtener los cursos');
      const data = await response.json();
      setCourses(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const createCourse = async (courseData: CreateCourseData) => {
    try {
      setError(null);
      
      const response = await fetch('/api/cursos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(courseData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear el curso');
      }

      const result = await response.json();
      
      await fetchCourses();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const updateCourse = async (id: string, updateData: UpdateCourseData) => {
    try {
      setError(null);
      
      const response = await fetch(`/api/cursos/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el curso');
      }

      const result = await response.json();
      
      await fetchCourses();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const deleteCourse = async (id: string) => {
    try {
      setError(null);
      
      const response = await fetch(`/api/cursos/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar el curso');
      }

      const result = await response.json();
      
      await fetchCourses();
      
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const getCourseById = useCallback(async (id: string) => {
    try {
      setError(null);
      
      const response = await fetch(`/api/cursos/${id}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener el curso');
      }
      
      const data = await response.json();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  }, []);

  return { 
    courses, 
    loading, 
    error, 
    fetchCourses,
    createCourse,
    updateCourse,
    deleteCourse,
    getCourseById
  };
};

export const useCoursesList = () => {
  const { courses, loading, error, fetchCourses } = useCourses();

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  return { courses, loading, error, fetchCourses };
};

export const useStudentCourses = (studentId: string) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/estudiantes/${studentId}/cursos`);
      if (!response.ok) throw new Error('Error al obtener los cursos del estudiante');
      const data = await response.json();
      setCourses(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    if (studentId) {
      fetchCourses();
    }
  }, [fetchCourses]);

  return { courses, loading, error, fetchCourses };
};
