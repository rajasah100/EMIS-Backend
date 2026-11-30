import { authed, badRequest, query } from '@/lib/http';
import { ALLOWED_TYPES, MAX_BYTES, destroyAsset, uploadBuffer } from '@/lib/cloudinary';

/** POST /api/upload — multipart field `file` · returns the Cloudinary asset */
export const POST = authed('any', async (req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!file || typeof file === 'string') throw badRequest('No file chosen');
  if (!ALLOWED_TYPES.includes(file.type)) throw badRequest('Unsupported file type (images, PDF, Word and Excel only)');
  if (file.size > MAX_BYTES) throw badRequest('The file is larger than 10 MB');

  const isImage = file.type.startsWith('image/');
  const result = await uploadBuffer(Buffer.from(await file.arrayBuffer()), {
    resourceType: isImage ? 'image' : 'raw',
    filename: file.name.replace(/\.[^.]+$/, ''),
  });
  return {
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type,
    originalName: file.name,
    bytes: result.bytes,
  };
});

/** DELETE /api/upload?publicId=…&resourceType=image */
export const DELETE = authed('any', async (req) => {
  const q = query(req);
  const publicId = q.get('publicId');
  if (!publicId) throw badRequest('publicId is required');
  await destroyAsset(publicId, q.get('resourceType') || 'image');
  return { ok: true };
});
