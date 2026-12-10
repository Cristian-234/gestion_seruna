
import { useState, useCallback } from 'react';

export interface Notice {
  id: string;
  title: string;
  body: string;
  date: string;
  sender: string;
  status: 'urgente' | 'informativo' | 'normal' | 'advertencia';
  file?: {
    name: string;
    size: string;
    type: string;
  };
}

interface NoticeRow {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
  remitente: string;
  estado: Notice['status'];
  nombre_archivo?: string | null;
  tamano_archivo: string;
  tipo_archivo: string;
}

export function useNotices() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/comunicados');
      if (!res.ok) throw new Error('Error fetching notices');
      const data: NoticeRow[] = await res.json();
      const mapped = data.map((n) => ({
        id: n.id,
        title: n.titulo,
        body: n.contenido,
        date: n.fecha,
        sender: n.remitente,
        status: n.estado,
        file: n.nombre_archivo ? {
          name: n.nombre_archivo,
          size: n.tamano_archivo,
          type: n.tipo_archivo
        } : undefined
      }));
      setNotices(mapped);
      return mapped;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const getNoticeById = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/comunicados/${id}`);
      if (!res.ok) throw new Error('Error fetching notice');
      const n = await res.json();
      return {
        id: n.id,
        title: n.titulo,
        body: n.contenido,
        date: n.fecha,
        sender: n.remitente,
        status: n.estado,
        file: n.nombre_archivo ? {
          name: n.nombre_archivo,
          size: n.tamano_archivo,
          type: n.tipo_archivo
        } : undefined
      };
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const createNotice = async (notice: Notice) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/comunicados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: notice.id,
          titulo: notice.title,
          fecha: new Date(notice.date).toISOString().split('T')[0],
          remitente: notice.sender,
          estado: notice.status,
          contenido: notice.body,
          nombre_archivo: notice.file?.name || null,
          tamano_archivo: notice.file?.size || null,
          tipo_archivo: notice.file?.type || null
        })
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detalle || 'Error creating notice');
      }
      await getNotices();
      return true;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateNotice = async (id: string, notice: Notice) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/comunicados/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: notice.title,
          fecha: new Date(notice.date).toISOString().split('T')[0],
          remitente: notice.sender,
          estado: notice.status,
          contenido: notice.body,
          nombre_archivo: notice.file?.name || null,
          tamano_archivo: notice.file?.size || null,
          tipo_archivo: notice.file?.type || null
        })
      });
      if (!res.ok) {
         const errorData = await res.json();
        throw new Error(errorData.detalle || 'Error updating notice');
      }
      await getNotices();
      return true;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const deleteNotice = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/comunicados/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detalle || 'Error deleting notice');
      }
      await getNotices();
      return true;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    notices,
    loading,
    error,
    getNotices,
    getNoticeById,
    createNotice,
    updateNotice,
    deleteNotice,
  };
}
