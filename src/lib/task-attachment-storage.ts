import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { taskStorage, type DocumentStorage } from '@/lib/school-record-storage';

const types = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' } as const;
type Extension = keyof typeof types;

export type TaskDownload = string | { bytes: Buffer; contentType: string; filename: string };
export type TaskAttachmentStorage = Omit<DocumentStorage, 'download'> & {
  download(url: string): TaskDownload | Promise<TaskDownload>;
};

export class TaskAttachmentNotFound extends Error {}

export function createLocalTaskStorage(root: string): TaskAttachmentStorage {
  const folder = resolve(root);

  function reference(url: string) {
    const match = /^seruna-local:([0-9a-f-]{36}\.(pdf|jpg|png))$/.exec(url);
    if (!match) throw new TaskAttachmentNotFound();
    return { path: join(folder, match[1]), extension: match[2] as Extension };
  }

  return {
    async upload(bytes, extension) {
      if (!Object.hasOwn(types, extension)) throw new Error('Tipo de archivo privado no permitido.');
      const name = `${randomUUID()}.${extension}`;
      await mkdir(folder, { recursive: true, mode: 0o700 });
      await writeFile(join(folder, name), bytes, { flag: 'wx', mode: 0o600 });
      return 'seruna-local:' + name;
    },
    async download(url) {
      const { path, extension } = reference(url);
      try {
        return { bytes: await readFile(path), contentType: types[extension], filename: `entrega.${extension}` };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new TaskAttachmentNotFound();
        throw error;
      }
    },
    async remove(url) {
      try { await unlink(reference(url).path); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    },
  };
}

export function configuredTaskStorage(): TaskAttachmentStorage {
  if (process.env.NODE_ENV !== 'production' && process.env.TASK_ATTACHMENT_STORAGE === 'local') {
    return createLocalTaskStorage(join(process.cwd(), '.db', 'seruna-entregas-privadas'));
  }
  return taskStorage;
}
