import { Router } from 'express';
import { z } from 'zod';
import { optionalEmail, phone10, time24, validate, patchOf } from '../../middleware/validate.js';
import { imageUpload, saveImage } from '../../lib/upload.js';
import { onlinePaymentsEnabled } from '../../lib/razorpay.js';
import { Settings, getSettings } from '../../models/Settings.js';

const router = Router();

const rupees = z.number().int('Use whole rupees').min(0).max(100000);
const forPayment = { cod: z.boolean().default(true), online: z.boolean().default(true) };
// Distance rows, saved nearest first.
const rows = (fields) =>
  z
    .array(z.object({ upToKm: z.number().positive('Enter a distance above 0 km').max(1000), ...fields }))
    .max(30)
    .transform((list) => list.toSorted((a, b) => a.upToKm - b.upToKm));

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
  minOrderSlabs: rows({ minOrder: rupees, cutoffTime: z.union([z.literal(''), time24]).default('') }),
  isDeliveryChargeEnabled: z.boolean(),
  deliveryChargeSlabs: rows({ amount: rupees, ...forPayment }),
  riderPayoutSlabs: rows({ amount: rupees }),
  surcharges: z.array(z.object({ name: z.string().trim().min(1).max(60), amount: rupees, ...forPayment })).max(20),
  enabledPaymentMethods: z.object({ cod: z.boolean(), online: z.boolean() }),
  isReferralEnabled: z.boolean(),
  referralRewardFriend: rupees,
  referralRewardReferrer: rupees,
  isBirthdayOfferEnabled: z.boolean(),
  birthdayCouponAmount: rupees,
  deliveryChargeMode: z.enum(['excluded', 'included']),
  commissionPercent: z.number().min(0).max(100),
  freeDeliveryAbove: z.number().min(0).max(100000),
  openingTime: time24,
  closingTime: time24,
  isOpen: z.boolean(),
});

// onlinePaymentsReady: the Razorpay keys are set on the server (read-only).
const view = (s) => ({ ...s.toJSON(), onlinePaymentsReady: onlinePaymentsEnabled() });

// GET /api/admin/settings
router.get('/', async (_req, res) => {
  res.json(view(await getSettings()));
});

// PUT /api/admin/settings — any subset of the fields
router.put('/', validate({ body: patchOf(settingsBody) }), async (req, res) => {
  await getSettings();
  res.json(view(await Settings.findByIdAndUpdate('store', { $set: req.body }, { returnDocument: 'after', runValidators: true })));
});

// POST /api/admin/settings/logo  multipart field "image" → sets settings.logo
router.post('/logo', imageUpload, async (req, res) => {
  const logo = await saveImage(req.file, 'store', req);
  res.json(await Settings.findByIdAndUpdate('store', { $set: { logo } }, { returnDocument: 'after', upsert: true }));
});

export default router;
