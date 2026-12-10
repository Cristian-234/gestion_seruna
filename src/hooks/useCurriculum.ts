import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';

interface ProgramaEstudio {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  departamento: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
  plan_estudios_url: string;
  instructor: string;
  id_instructor?: string;
}

interface CrearProgramaData {
  codigo: string;
  nombre: string;
  descripcion: string;
  departamento: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
  plan_estudios_url: string;
  instructor: string;
  id_instructor?: string;
}

export const useCurriculum = () => {
  const [programas, setProgramas] = useState<ProgramaEstudio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const obtenerProgramas = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/programas-estudio');
      if (!response.ok) {
        throw new Error('Error al obtener programas de estudio');
      }
      const data = await response.json();
      setProgramas(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los programas de estudio',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const crearPrograma = async (datos: CrearProgramaData) => {
    try {
      const response = await fetch('/api/programas-estudio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(datos),
      });

      if (!response.ok) {
        throw new Error('Error al crear programa de estudio');
      }

      const resultado = await response.json();
      await obtenerProgramas();
      
      toast({
        title: 'Éxito',
        description: 'Programa de estudio creado exitosamente',
      });

      return resultado;
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido';
      toast({
        title: 'Error',
        description: `No se pudo crear el programa de estudio: ${mensaje}`,
        variant: 'destructive',
      });
      throw err;
    }
  };

  const actualizarPrograma = async (id: string, datos: Partial<CrearProgramaData>) => {
    try {
      const response = await fetch(`/api/programas-estudio/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(datos),
      });

      if (!response.ok) {
        throw new Error('Error al actualizar programa de estudio');
      }

      await obtenerProgramas();
      
      toast({
        title: 'Éxito',
        description: 'Programa de estudio actualizado exitosamente',
      });
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido';
      toast({
        title: 'Error',
        description: `No se pudo actualizar el programa de estudio: ${mensaje}`,
        variant: 'destructive',
      });
      throw err;
    }
  };

  const eliminarPrograma = async (id: string) => {
    try {
      const response = await fetch(`/api/programas-estudio/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Error al eliminar programa de estudio');
      }

      await obtenerProgramas();
      
      toast({
        title: 'Éxito',
        description: 'Programa de estudio eliminado exitosamente',
      });
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido';
      toast({
        title: 'Error',
        description: `No se pudo eliminar el programa de estudio: ${mensaje}`,
        variant: 'destructive',
      });
      throw err;
    }
  };

  useEffect(() => {
    obtenerProgramas();
  }, [obtenerProgramas]);

  return {
    programas,
    loading,
    error,
    crearPrograma,
    actualizarPrograma,
    eliminarPrograma,
    obtenerProgramas,
  };
};
