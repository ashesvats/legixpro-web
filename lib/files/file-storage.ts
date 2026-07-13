import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const STORAGE_ROOT = path.join(process.cwd(), 'storage', 'files');

type StoreFileInput = {
  file: File;
};

export type StoredFileResult = {
  storagePath: string;
  sizeBytes: number;
  extension: string;
  checksum: string;
  mimeType: string;
};

type StoreBufferInput = {
  buffer: Buffer;
  extension: string;
  mimeType: string;
};

function sanitizeExtension(name: string): string {
  const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '');
  return ext;
}

export function resolveStoredFileAbsolutePath(storagePath: string): string {
  return path.join(STORAGE_ROOT, storagePath);
}

export async function ensureStorageRoot(): Promise<void> {
  await mkdir(STORAGE_ROOT, { recursive: true });
}

export async function storeUploadedFile(input: StoreFileInput): Promise<StoredFileResult> {
  await ensureStorageRoot();

  const extension = sanitizeExtension(input.file.name);
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const relativeDir = path.join(year, month);
  const filename = `${randomUUID()}${extension}`;
  const storagePath = path.join(relativeDir, filename);
  const absolutePath = resolveStoredFileAbsolutePath(storagePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });

  const bytes = Buffer.from(await input.file.arrayBuffer());
  await writeFile(absolutePath, bytes);

  const checksum = createHash('sha256').update(bytes).digest('hex');
  const fileStats = await stat(absolutePath);

  return {
    storagePath,
    sizeBytes: fileStats.size,
    extension,
    checksum,
    mimeType: input.file.type || 'application/octet-stream',
  };
}

export async function storeGeneratedBuffer(input: StoreBufferInput): Promise<StoredFileResult> {
  await ensureStorageRoot();

  const normalizedExtension = input.extension.startsWith('.') ? input.extension : `.${input.extension}`;
  const extension = sanitizeExtension(normalizedExtension);
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const relativeDir = path.join(year, month);
  const filename = `${randomUUID()}${extension}`;
  const storagePath = path.join(relativeDir, filename);
  const absolutePath = resolveStoredFileAbsolutePath(storagePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, input.buffer);

  const checksum = createHash('sha256').update(input.buffer).digest('hex');
  const fileStats = await stat(absolutePath);

  return {
    storagePath,
    sizeBytes: fileStats.size,
    extension,
    checksum,
    mimeType: input.mimeType,
  };
}

export async function readStoredFile(storagePath: string): Promise<Buffer> {
  const absolutePath = resolveStoredFileAbsolutePath(storagePath);
  return readFile(absolutePath);
}
