import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';

interface Comentario {
  id: number;
  id_estudiante: string;
  autor: string;
  comentario: string;
  fecha: string;
  nombre_estudiante: string;
  primer_nombre: string;
  apellido: string;
  url_avatar?: string;
}

interface Estudiante {
  id: string;
  nombre: string;
  primer_nombre: string;
  apellido: string;
  url_avatar?: string;
  telefono?: string;
  nombre_tutor?: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
}

interface EnviarComentarioData {
  id_estudiante: string;
  autor: string;
  comentario: string;
}

export const useRetroalimentacion = () => {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const obtenerComentarios = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/retroalimentacion');
      if (!response.ok) {
        throw new Error('Error al obtener comentarios');
      }
      const data = await response.json();
      setComentarios(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los comentarios',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const obtenerComentariosEstudiante = useCallback(async (idEstudiante: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/retroalimentacion/estudiante/${idEstudiante}`);
      if (!response.ok) {
        throw new Error('Error al obtener comentarios del estudiante');
      }
      const data = await response.json();
      setComentarios(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los comentarios del estudiante',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const obtenerEstudiantesFiltrados = useCallback(async (filtros: { nivel?: string; grado?: number; seccion?: string }) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtros.nivel) params.append('nivel', filtros.nivel);
      if (filtros.grado) params.append('grado', filtros.grado.toString());
      if (filtros.seccion) params.append('seccion', filtros.seccion);

      const response = await fetch(`/api/retroalimentacion/estudiantes-filtrados?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Error al obtener estudiantes');
      }
      const data = await response.json();
      setEstudiantes(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los estudiantes',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const enviarComentario = useCallback(async (datos: EnviarComentarioData) => {
    try {
      const response = await fetch('/api/retroalimentacion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(datos),
      });

      if (!response.ok) {
        throw new Error('Error al enviar comentario');
      }

      await obtenerComentarios();
      
      toast({
        title: 'Éxito',
        description: 'Comentario enviado exitosamente',
      });
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido';
      toast({
        title: 'Error',
        description: `No se pudo enviar el comentario: ${mensaje}`,
        variant: 'destructive',
      });
      throw err;
    }
  }, [obtenerComentarios, toast]);

  useEffect(() => {
    obtenerComentarios();
  }, [obtenerComentarios]);

  return {
    comentarios,
    estudiantes,
    loading,
    error,
    obtenerComentarios,
    obtenerComentariosEstudiante,
    obtenerEstudiantesFiltrados,
    enviarComentario,
  };
}; 