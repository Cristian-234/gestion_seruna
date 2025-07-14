import { useState, useEffect, useCallback } from 'react';

export interface RegistroAsistencia {
  id: string;
  id_estudiante: string;
  nombre_estudiante: string;
  id_curso: string;
  nombre_curso: string;
  fecha: string;
  estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

export interface EstadisticaAsistencia {
  estado: 'presente' | 'ausente' | 'tarde' | 'justificado';
  estudiantes: number;
  color_relleno: string;
}

export interface AsistenciaPorFecha {
  fecha: string;
  presente: number;
  ausente: number;
  tarde: number;
  justificado: number;
}

export interface CursoAsistencia {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  horario: string;
  instructor: string;
  id_instructor: string;
  avatar_instructor: string;
  cantidad_estudiantes_matriculados: number;
  capacidad: number;
  departamento: string;
  url_plan_estudios: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
  nombre_instructor: string;
  apellido_instructor: string;
  estudiantes_matriculados: number;
  nombre_completo_instructor: string;
}

export interface EstudianteAsistencia {
  id: string;
  primer_nombre: string;
  apellido: string;
  nombre: string;
  url_avatar: string;
  correo: string;
  seccion: string;
  nivel: string;
  grado: number;
  departamento: string;
  ciudad: string;
  id_curso: string;
  nombre_curso: string;
  codigo_curso: string;
  horario_curso: string;
  instructor_curso: string;
  estado_asistencia: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado' | 'Pendiente';
  id_registro_asistencia: string | null;
}

export interface FiltrosAsistencia {
  nivel?: string;
  grado?: string;
  seccion?: string;
  curso?: string;
  fecha?: string;
}

export interface FiltrosCursos {
  instructor?: string;
  nivel?: string;
  grado?: string;
  seccion?: string;
}

export const useAsistencia = () => {
  const [registros, setRegistros] = useState<RegistroAsistencia[]>([]);
  const [estadisticas, setEstadisticas] = useState<EstadisticaAsistencia[]>([]);
  const [asistenciaPorFecha, setAsistenciaPorFecha] = useState<AsistenciaPorFecha[]>([]);
  const [estudiantes, setEstudiantes] = useState<EstudianteAsistencia[]>([]);
  const [cursos, setCursos] = useState<CursoAsistencia[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const obtenerCursos = useCallback(async (filtros?: FiltrosCursos) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filtros?.instructor) params.append('instructor', filtros.instructor);
      if (filtros?.nivel) params.append('nivel', filtros.nivel);
      if (filtros?.grado) params.append('grado', filtros.grado);
      if (filtros?.seccion) params.append('seccion', filtros.seccion);
      
      const res = await fetch(`/api/asistencia/cursos?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener cursos');
      const data = await res.json();
      setCursos(data);
      return data;
    } catch (err) {
      setError('Error al obtener cursos');
      console.error('Error obteniendo cursos:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerRegistros = useCallback(async (filtros?: FiltrosAsistencia) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filtros?.curso) params.append('curso', filtros.curso);
      if (filtros?.fecha) params.append('fecha', filtros.fecha);
      if (filtros?.nivel) params.append('nivel', filtros.nivel);
      if (filtros?.grado) params.append('grado', filtros.grado);
      if (filtros?.seccion) params.append('seccion', filtros.seccion);
      
      const res = await fetch(`/api/asistencia?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener registros de asistencia');
      const data = await res.json();
      setRegistros(data);
    } catch (err) {
      setError('Error al obtener registros de asistencia');
      console.error('Error obteniendo registros:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerEstadisticas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia/estadisticas');
      if (!res.ok) throw new Error('Error al obtener estadísticas de asistencia');
      const data = await res.json();
      setEstadisticas(data.generalStats || []);
    } catch (err) {
      setError('Error al obtener estadísticas de asistencia');
      console.error('Error obteniendo estadísticas:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerAsistenciaPorFecha = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia?porFecha=1');
      if (!res.ok) throw new Error('Error al obtener asistencia por fecha');
      const data = await res.json();
      setAsistenciaPorFecha(data);
    } catch (err) {
      setError('Error al obtener asistencia por fecha');
      console.error('Error obteniendo asistencia por fecha:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerEstudiantesConFiltros = useCallback(async (filtros: FiltrosAsistencia) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filtros.curso) params.append('curso', filtros.curso);
      if (filtros.nivel) params.append('nivel', filtros.nivel);
      if (filtros.grado) params.append('grado', filtros.grado);
      if (filtros.seccion) params.append('seccion', filtros.seccion);
      if (filtros.fecha) params.append('fecha', filtros.fecha);
      
      const res = await fetch(`/api/asistencia/estudiantes?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener estudiantes');
      const data = await res.json();
      setEstudiantes(data);
      return data;
    } catch (err) {
      setError('Error al obtener estudiantes');
      console.error('Error obteniendo estudiantes:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const crearRegistro = useCallback(async (registro: Omit<RegistroAsistencia, 'id'>) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: [registro] })
      });
      if (!res.ok) throw new Error('Error al crear registro de asistencia');
      await obtenerRegistros();
      const data = await res.json();
      return { success: true, id: data.id };
    } catch (err) {
      setError('Error al crear registro de asistencia');
      console.error('Error creando registro:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, [obtenerRegistros]);

  const guardarAsistenciaMasiva = useCallback(async (
    curso: string, 
    fecha: string, 
    registros: Array<{id_estudiante: string, nombre_estudiante: string, estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado'}>
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bulkSave: {
            curso,
            fecha,
            registros
          }
        })
      });
      
      if (!res.ok) throw new Error('Error al guardar asistencia masiva');
      
      const data = await res.json();
      await obtenerRegistros();
      return { success: true, message: data.message, registrosGuardados: data.registrosGuardados };
    } catch (err) {
      setError('Error al guardar asistencia masiva');
      console.error('Error guardando asistencia masiva:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, [obtenerRegistros]);

  const actualizarRegistro = useCallback(async (id: string, estado: RegistroAsistencia['estado']) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/asistencia`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, estado })
      });
      if (!res.ok) throw new Error('Error al actualizar registro de asistencia');
      await obtenerRegistros();
      return { success: true };
    } catch (err) {
      setError('Error al actualizar registro de asistencia');
      console.error('Error actualizando registro:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, [obtenerRegistros]);

  const eliminarRegistro = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/asistencia`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!res.ok) throw new Error('Error al eliminar registro de asistencia');
      await obtenerRegistros();
      return { success: true };
    } catch (err) {
      setError('Error al eliminar registro de asistencia');
      console.error('Error eliminando registro:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, [obtenerRegistros]);

  const obtenerAsistenciaPorCurso = useCallback(async (idCurso: string, fecha: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/asistencia?curso=${idCurso}&fecha=${fecha}`);
      if (!res.ok) throw new Error('Error al obtener asistencia por curso');
      const data = await res.json();
      return data as RegistroAsistencia[];
    } catch (err) {
      setError('Error al obtener asistencia por curso');
      console.error('Error obteniendo asistencia por curso:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const obtenerEstudiantesPorCurso = useCallback(async (idCurso: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/asistencia/estudiantes?curso=${idCurso}`);
      if (!res.ok) throw new Error('Error al obtener estudiantes del curso');
      const data = await res.json();
      return data;
    } catch (err) {
      setError('Error al obtener estudiantes del curso');
      console.error('Error obteniendo estudiantes:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    obtenerRegistros();
    obtenerEstadisticas();
    obtenerAsistenciaPorFecha();
  }, [obtenerRegistros, obtenerEstadisticas, obtenerAsistenciaPorFecha]);

  return {
    registros,
    estadisticas,
    asistenciaPorFecha,
    estudiantes,
    cursos,
    loading,
    error,
    obtenerCursos,
    crearRegistro,
    guardarAsistenciaMasiva,
    actualizarRegistro,
    eliminarRegistro,
    obtenerAsistenciaPorCurso,
    obtenerEstudiantesPorCurso,
    obtenerEstudiantesConFiltros,
    refrescarDatos: () => {
      obtenerRegistros();
      obtenerEstadisticas();
      obtenerAsistenciaPorFecha();
    }
  };
}; 

export const useFiltrosAsistencia = () => {
  const [filtros, setFiltros] = useState<FiltrosAsistencia>({});
  const [cursosDisponibles, setCursosDisponibles] = useState<CursoAsistencia[]>([]);
  const [niveles, setNiveles] = useState<string[]>([]);
  const [grados, setGrados] = useState<number[]>([]);
  const [secciones, setSecciones] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const obtenerOpcionesFiltros = useCallback(async () => {
    setLoading(true);
    try {
      const [resCursos, resOpciones] = await Promise.all([
        fetch('/api/asistencia/cursos'),
        fetch('/api/asistencia/opciones-filtros')
      ]);
      
      if (!resCursos.ok) throw new Error('Error al obtener cursos');
      if (!resOpciones.ok) throw new Error('Error al obtener opciones de filtros');
      
      const [cursos, opciones] = await Promise.all([
        resCursos.json(),
        resOpciones.json()
      ]);
      
      setCursosDisponibles(cursos);
      setNiveles(opciones.niveles || []);
      setGrados(opciones.grados || []);
      setSecciones(opciones.secciones || []);
    } catch (error) {
      console.error('Error obteniendo opciones de filtros:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const actualizarFiltro = useCallback((campo: keyof FiltrosAsistencia, valor: string | undefined) => {
    setFiltros(prev => ({
      ...prev,
      [campo]: valor
    }));
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros({});
  }, []);

  const obtenerCursosFiltrados = useCallback(() => {
    return cursosDisponibles.filter(curso => {
      if (filtros.nivel && curso.nivel !== filtros.nivel) return false;
      if (filtros.grado && curso.grado !== parseInt(filtros.grado)) return false;
      if (filtros.seccion && curso.seccion !== filtros.seccion) return false;
      return true;
    });
  }, [cursosDisponibles, filtros]);

  useEffect(() => {
    obtenerOpcionesFiltros();
  }, [obtenerOpcionesFiltros]);

  return {
    filtros,
    cursosDisponibles,
    niveles,
    grados,
    secciones,
    loading,
    actualizarFiltro,
    limpiarFiltros,
    obtenerCursosFiltrados,
    refrescarOpciones: obtenerOpcionesFiltros
  };
}; 

export const useAsistenciaEstudiantes = () => {
  const [estudiantes, setEstudiantes] = useState<EstudianteAsistencia[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const obtenerEstudiantes = useCallback(async (filtros: FiltrosAsistencia) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filtros.curso) params.append('curso', filtros.curso);
      if (filtros.nivel) params.append('nivel', filtros.nivel);
      if (filtros.grado) params.append('grado', filtros.grado);
      if (filtros.seccion) params.append('seccion', filtros.seccion);
      if (filtros.fecha) params.append('fecha', filtros.fecha);
      
      const res = await fetch(`/api/asistencia/estudiantes?${params.toString()}`);
      if (!res.ok) throw new Error('Error al obtener estudiantes');
      const data = await res.json();
      setEstudiantes(data);
      return data;
    } catch (err) {
      setError('Error al obtener estudiantes');
      console.error('Error obteniendo estudiantes:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const guardarAsistenciaEstudiante = useCallback(async (
    idEstudiante: string,
    idCurso: string,
    fecha: string,
    estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado'
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: [{
            id_estudiante: idEstudiante,
            nombre_estudiante: estudiantes.find(e => e.id === idEstudiante)?.nombre || '',
            id_curso: idCurso,
            nombre_curso: estudiantes.find(e => e.id === idEstudiante)?.nombre_curso || '',
            fecha,
            estado
          }]
        })
      });
      
      if (!res.ok) throw new Error('Error al guardar asistencia');
      
      const data = await res.json();
      await obtenerEstudiantes({ curso: idCurso, fecha });
      return { success: true, data };
    } catch (err) {
      setError('Error al guardar asistencia');
      console.error('Error guardando asistencia:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, [estudiantes, obtenerEstudiantes]);

  const actualizarAsistenciaEstudiante = useCallback(async (
    idRegistro: string,
    estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado'
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/asistencia', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: idRegistro, estado })
      });
      
      if (!res.ok) throw new Error('Error al actualizar asistencia');
      
      const data = await res.json();
      setEstudiantes(prev => prev.map(est => 
        est.id_registro_asistencia === idRegistro 
          ? { ...est, estado_asistencia: estado }
          : est
      ));
      return { success: true, data };
    } catch (err) {
      setError('Error al actualizar asistencia');
      console.error('Error actualizando asistencia:', err);
      return { success: false, error: err };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    estudiantes,
    loading,
    error,
    obtenerEstudiantes,
    guardarAsistenciaEstudiante,
    actualizarAsistenciaEstudiante
  };
}; 