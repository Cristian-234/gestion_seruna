import { useState, useCallback } from 'react';

export function useCalificaciones() {
  const [opcionesFiltros, setOpcionesFiltros] = useState<any>(null);
  const [materias, setMaterias] = useState<string[]>([]);
  const [estudiantes, setEstudiantes] = useState<any[]>([]);
  const [reporteClase, setReporteClase] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const obtenerOpcionesFiltros = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/calificaciones/opciones-filtros');
      if (!res.ok) throw new Error('Error al obtener opciones de filtros');
      const data = await res.json();
      setOpcionesFiltros(data);
      return data;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerMaterias = useCallback(async ({ nivel, grado, seccion }: { nivel: string, grado: string, seccion: string }) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ nivel, grado, seccion });
      const res = await fetch(`/api/calificaciones/materias?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener materias');
      const data = await res.json();
      setMaterias(data.materias);
      return data.materias;
    } catch (e: any) {
      setError(e.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerEstudiantes = useCallback(async ({ nivel, grado, seccion }: { nivel: string, grado: string, seccion: string }) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ nivel, grado, seccion });
      const res = await fetch(`/api/calificaciones/estudiantes?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener estudiantes');
      const data = await res.json();
      setEstudiantes(data.estudiantes);
      return data.estudiantes;
    } catch (e: any) {
      setError(e.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerReporteClase = useCallback(async ({ nivel, grado, seccion, sesion, id_estudiante }: { nivel: string, grado: string, seccion: string, sesion: string, id_estudiante?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ nivel, grado, seccion, sesion });
      if (id_estudiante) {
        params.append('id_estudiante', id_estudiante);
      }
      const res = await fetch(`/api/calificaciones/reportes-clase?${params.toString()}`);
      if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || 'Error al obtener reporte de clase');
      }
      const data = await res.json();
      setReporteClase(data);
      return data;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    opcionesFiltros,
    materias,
    estudiantes,
    reporteClase,
    loading,
    error,
    obtenerOpcionesFiltros,
    obtenerMaterias,
    obtenerEstudiantes,
    obtenerReporteClase,
  };
}
