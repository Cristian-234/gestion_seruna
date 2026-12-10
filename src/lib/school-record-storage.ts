import { randomUUID } from 'node:crypto';
import cloudinary from '@/lib/cloudinary';

export interface DocumentStorage {
  upload(bytes: Buffer, extension: string): Promise<string>;
  download(url: string): string;
  remove(url: string): Promise<void>;
}

function assetId(url: string, folder: string) {
  const parsed = new URL(url);
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const match = parsed.pathname.match(/^\/([^/]+)\/raw\/authenticated\/(?:v\d+\/)?(([a-z-]+)\/[a-f0-9-]+\.(?:pdf|jpg|png))$/);
  if (parsed.origin !== 'https://res.cloudinary.com' || !match || match[1] !== cloud || match[3] !== folder) {
    throw new Error('Referencia de archivo privado no reconocida');
  }
  return match[2];
}

function createPrivateStorage(folder: string): DocumentStorage {
  return {
    async upload(bytes, extension) {
      if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        throw new Error('Cloudinary no está configurado.');
      }
      const publicId = `${folder}/${randomUUID()}.${extension}`;
      const version = await new Promise<number>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({
          public_id: publicId, resource_type: 'raw', type: 'authenticated', overwrite: false,
        }, (error, result) => {
          if (error || !result) reject(error ?? new Error('El proveedor no devolvió un archivo.'));
          else resolve(result.version);
        });
        stream.once('error', reject);
        stream.end(bytes);
      });
      try {
        // Authenticated uploads can return a signed secure_url; persist only the unsigned locator.
        const url = cloudinary.url(publicId, {
          resource_type: 'raw', type: 'authenticated', version, secure: true, sign_url: false,
        });
        assetId(url, folder);
        return url;
      } catch (error) {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'raw', type: 'authenticated' })
          .catch(() => console.error('No se pudo limpiar un archivo privado huérfano.'));
        throw error;
      }
    },
    download(url) {
      return cloudinary.utils.private_download_url(assetId(url, folder), '', {
        resource_type: 'raw', type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 60, attachment: true,
      });
    },
    async remove(url) {
      const result = await cloudinary.uploader.destroy(assetId(url, folder), { resource_type: 'raw', type: 'authenticated' });
      if (!['ok', 'not found'].includes(result.result)) throw new Error('No se pudo eliminar el archivo del proveedor.');
    },
  };
}

export const privateStorage = createPrivateStorage('seruna-expedientes');
export const taskStorage = createPrivateStorage('seruna-entregas');
