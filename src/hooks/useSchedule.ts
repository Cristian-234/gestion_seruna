
import { useState, useCallback } from 'react';

export interface Schedule {
  id: string;
  dia: string;
  hora_inicio: string;
  hora_fin: string;
  materia: string;
  id_curso?: string | null;
  id_docente?: string | null;
  seccion?: string | null;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
}

export interface CreateScheduleData {
  dia: string;
  hora_inicio: string;
  hora_fin: string;
  materia: string;
  id_curso?: string | null;
  id_docente?: string | null;
  seccion?: string | null;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
}

export const useSchedule = () => {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSchedules = useCallback(async (filters?: { nivel: string; grado: string; seccion: string }) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters) {
        if(filters.nivel) params.append('nivel', filters.nivel);
        if(filters.grado) params.append('grado', filters.grado);
        if(filters.seccion) params.append('seccion', filters.seccion);
      }
      
      const response = await fetch(`/api/horarios?${params.toString()}`);
      if (!response.ok) throw new Error('Error al obtener los horarios');
      const data = await response.json();
      setSchedules(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, []);

  const createSchedule = async (scheduleData: CreateScheduleData) => {
    try {
      setError(null);
      const response = await fetch('/api/horarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scheduleData),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al crear el horario');
      }
      const result = await response.json();
      await fetchSchedules();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const updateSchedule = async (id: string, updateData: Partial<CreateScheduleData>) => {
    try {
      setError(null);
      const response = await fetch(`/api/horarios/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al actualizar el horario');
      }
      const result = await response.json();
      // No refetch schedules here to avoid overwriting the local state during an edit session.
      // The calling component will refetch after the save operation is complete.
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  const deleteSchedule = async (id: string) => {
    try {
      setError(null);
      const response = await fetch(`/api/horarios/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar el horario');
      }
      const result = await response.json();
      await fetchSchedules();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      throw err;
    }
  };

  return {
    schedules,
    loading,
    error,
    fetchSchedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    setSchedules,
  };
};
