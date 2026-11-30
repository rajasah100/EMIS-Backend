import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const FOLDER = process.env.CLOUDINARY_FOLDER || 'salhesh-campus';

export const ALLOWED_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

/** Stream a buffer straight to Cloudinary (nothing is written to disk) */
export function uploadBuffer(
  buffer: Buffer,
  { resourceType = 'auto', filename }: { resourceType?: 'image' | 'raw' | 'auto'; filename?: string } = {},
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: FOLDER,
        resource_type: resourceType,
        use_filename: Boolean(filename),
        filename_override: filename,
        unique_filename: true,
        overwrite: false,
      },
      (err, result) => (err || !result ? reject(err || new Error('Upload failed')) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export async function destroyAsset(publicId: string, resourceType = 'image') {
  if (!publicId) return null;
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    console.error('Cloudinary delete failed:', (err as Error).message);
    return null;
  }
}

/** Every Cloudinary asset inside a record (used when the record is deleted) */
export function collectAssets(doc: unknown) {
  const out: { publicId: string; resourceType: string }[] = [];
  const walk = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(walk); return; }
    const v = value as Record<string, unknown>;
    if (typeof v.publicId === 'string' && v.publicId) {
      out.push({ publicId: v.publicId, resourceType: String(v.resourceType || 'image') });
      return;
    }
    Object.values(v).forEach(walk);
  };
  walk(doc);
  return out;
}

export const destroyAll = (doc: unknown) => Promise.all(
  collectAssets(doc).map((a) => destroyAsset(a.publicId, a.resourceType)),
);
