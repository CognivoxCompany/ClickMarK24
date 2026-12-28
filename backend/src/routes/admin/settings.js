import { Router } from 'express';
import { z } from 'zod';
import { optionalEmail, phone10, time24, validate, patchOf } from '../../middleware/validate.js';
import { imageUpload, saveImage } from '../../lib/upload.js';
import { Settings, getSettings } from '../../models/Settings.js';

const router = Router();

const settingsBody = z.object({
  storeName: z.string().trim().min(2).max(80),
  logo: z.string().max(500),
  phone: phone10,
  email: optionalEmail,
  address: z.string().trim().max(300),
  storeLat: z.number().min(-90).max(90).nullable(),
  storeLng: z.number().min(-180).max(180).nullable(),
  deliveryRadiusKm: z.number().min(0).max(100),
  minOrderValue: z.number().min(0).max(100000),
  deliveryCharge: z.number().min(0).max(10000),
  deliveryChargeMode: z.enum(['excluded', 'included']),
  commissionPercent: z.number().min(0).max(100),
  freeDeliveryAbove: z.number().min(0).max(100000),
  openingTime: time24,
  closingTime: time24,
  isOpen: z.boolean(),
});

// GET /api/admin/settings
router.get('/', async (_req, res) => {
  res.json(await getSettings());
});

// PUT /api/admin/settings — any subset of the fields
router.put('/', validate({ body: patchOf(settingsBody) }), async (req, res) => {
  await getSettings();
  res.json(await Settings.findByIdAndUpdate('store', { $set: req.body }, { returnDocument: 'after', runValidators: true }));
});

// POST /api/admin/settings/logo  multipart field "image" → sets settings.logo
router.post('/logo', imageUpload, async (req, res) => {
  const logo = await saveImage(req.file, 'store', req);
  res.json(await Settings.findByIdAndUpdate('store', { $set: { logo } }, { returnDocument: 'after', upsert: true }));
});

export default router;
