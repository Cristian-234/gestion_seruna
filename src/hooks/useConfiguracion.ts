import { useState } from 'react';

export interface ConfiguracionInstitucion {
  id?: number;
  nombre: string;
  email: string;
  telefono?: string;
  direccion?: string;
  facebook?: string;
  twitter?: string;
  instagram?: string;
}

export function useConfiguracion() {
  const [config, setConfig] = useState<ConfiguracionInstitucion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getConfig = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/configuracion');
      if (!res.ok) throw new Error('Error al obtener la configuración');
      const data = await res.json();
      setConfig(data);
      return data;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      setConfig(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async (newConfig: ConfiguracionInstitucion) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/configuracion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newConfig),
      });
      if (!res.ok) throw new Error('Error al guardar la configuración');
      await getConfig();
      return true;
    } catch (err) {
      setError((err instanceof Error ? err.message : String(err)));
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { config, loading, error, getConfig, saveConfig };
} 