import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError, badRequest } from './errors.js';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Keeps the file in memory; saveImage() decides where it goes.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.upload.maxBytes, files: 1 },
  fileFilter: (_req, file, cb) =>
    TYPES[file.mimetype] ? cb(null, true) : cb(badRequest('Only JPG, PNG or WebP images are allowed')),
}).single('image');

let cloudinaryReady = false;
const setupCloudinary = () => {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) throw new ApiError(503, 'Cloudinary is not configured (CLOUDINARY_* in .env)');
  if (!cloudinaryReady) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    cloudinaryReady = true;
  }
};

// Saves an uploaded image and returns its public URL.
// UPLOAD_DRIVER=cloudinary → Cloudinary; otherwise → backend/uploads (served at /uploads).
export const saveImage = async (file, folder = 'misc', req) => {
  if (!file) throw badRequest('Attach an image in the "image" form field');
  const safeFolder = String(folder).replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'misc';

  if (env.upload.driver === 'cloudinary') {
    setupCloudinary();
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: `${env.cloudinary.folder}/${safeFolder}`, resource_type: 'image' }, (err, res) =>
          err ? reject(new ApiError(502, `Image upload failed: ${err.message}`)) : resolve(res),
        )
        .end(file.buffer);
    });
    return result.secure_url;
  }

  const dir = path.join(UPLOAD_DIR, safeFolder);
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${TYPES[file.mimetype]}`;
  await writeFile(path.join(dir, name), file.buffer);
  const base = env.upload.publicBaseUrl || `${req.protocol}://${req.get('host')}`;
  return `${base}/uploads/${safeFolder}/${name}`;
};
