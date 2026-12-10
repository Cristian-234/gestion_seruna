import type { NextApiRequest, NextApiResponse } from 'next';
import cloudinary from '@/lib/cloudinary';
import formidable from 'formidable';
import fs from 'fs';
import path from 'path';

export const config = {
  api: { bodyParser: false }
};

type UploadedFile = { filepath?: string; path?: string; originalFilename?: string | null };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const form = formidable();

  form.parse(req, async (err: unknown, _fields: unknown, files: { file?: UploadedFile | UploadedFile[] }) => {
    if (err) return res.status(500).json({ error: 'Error al procesar archivo' });

    // Soportar tanto un solo archivo como un array de archivos
    let file = files.file;
    if (Array.isArray(file)) file = file[0];
    if (!file) return res.status(400).json({ error: 'Archivo no recibido' });

    // Obtener la ruta del archivo temporal
    const filePath = file.filepath || file.path;
    if (!filePath) {
      return res.status(400).json({ error: 'No se pudo obtener la ruta temporal del archivo' });
    }

    // Generar public_id con extensión .pdf
    const ext = path.extname(file.originalFilename || '') || '.pdf';
    const baseName = path.basename(file.originalFilename || 'syllabus', ext);
    const publicId = `${baseName}-${Date.now()}${ext}`;

    try {
      console.log('Intentando subir archivo a Cloudinary:', filePath);
      const upload = await cloudinary.uploader.upload(filePath, {
        folder: 'syllabus',
        resource_type: 'raw',
        public_id: publicId,
      });
      console.log('Respuesta de Cloudinary:', upload);
      return res.status(200).json({ url: upload.secure_url, public_id: upload.public_id });
    } catch (error) {
      console.error('Error Cloudinary:', error);
      return res.status(500).json({ error: 'Error al subir a Cloudinary', detalle: error });
    } finally {
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        console.warn('No se pudo borrar el archivo temporal:', e);
      }
    }
  });
}
