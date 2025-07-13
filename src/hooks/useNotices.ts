import { useState } from 'react';

export interface Notice {
  id: string;
  title: string;
  body: string;
  date: string;
  sender: string;
  status: string;
  file?: {
    name: string;
    size: string;
    type: string;
  };
}

export function useNotices() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getNotices = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/comunicados');
      if (!res.ok) throw new Error('Error fetching notices');
      const data = await res.json();
      const mapped = data.map((n: any) => ({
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
    } catch (err: any) {
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  };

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
    } catch (err: any) {
      setError(err.message);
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
          fecha: notice.date,
          remitente: notice.sender,
          estado: notice.status,
          contenido: notice.body,
          nombre_archivo: notice.file?.name || null,
          tamano_archivo: notice.file?.size || null,
          tipo_archivo: notice.file?.type || null
        })
      });
      if (!res.ok) throw new Error('Error creating notice');
      await getNotices();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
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
          fecha: notice.date,
          remitente: notice.sender,
          estado: notice.status,
          contenido: notice.body,
          nombre_archivo: notice.file?.name || null,
          tamano_archivo: notice.file?.size || null,
          tipo_archivo: notice.file?.type || null
        })
      });
      if (!res.ok) throw new Error('Error updating notice');
      await getNotices();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const deleteNotice = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/comunicados/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Error deleting notice');
      await getNotices();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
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
    setNotices
  };
} 