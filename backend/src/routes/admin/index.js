import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { phone10, validate } from '../../middleware/validate.js';
import { imageUpload, saveImage } from '../../lib/upload.js';
import dashboard from './dashboard.js';
import orders from './orders.js';
import categories from './categories.js';
import products from './products.js';
import customers from './customers.js';
import deliveryStaff from './deliveryStaff.js';
import vendors from './vendors.js';
import enquiries from './enquiries.js';
import banners from './banners.js';
import combos from './combos.js';
import coupons from './coupons.js';
import support from './support.js';
import reviews from './reviews.js';
import notifications from './notifications.js';
import settings from './settings.js';

const router = Router();

// Every /api/admin route needs a signed-in admin.
router.use(authenticate, requireRole('admin'));

router.use('/dashboard', dashboard);
router.use('/orders', orders);
router.use('/categories', categories);
router.use('/products', products);
router.use('/customers', customers);
router.use('/delivery-staff', deliveryStaff);
router.use('/vendors', vendors);
router.use('/enquiries', enquiries);
router.use('/banners', banners);
router.use('/combos', combos);
router.use('/coupons', coupons);
router.use('/support', support);
router.use('/reviews', reviews);
router.use('/notifications', notifications);
router.use('/settings', settings);

// GET /api/admin/profile — the signed-in admin (Settings → Admin Profile)
router.get('/profile', (req, res) => res.json(req.user));

// PUT /api/admin/profile  { name?, phone? }
// Email and password are changed with the Firebase client SDK, not here.
router.put(
  '/profile',
  validate({ body: z.object({ name: z.string().trim().min(2).max(80).optional(), phone: phone10.optional() }) }),
  async (req, res) => {
    Object.assign(req.user, req.body);
    await req.user.save();
    res.json(req.user);
  },
);

// POST /api/admin/uploads?folder=categories  multipart field "image" → { url }
// For any image (category image, new product before it is saved, ...).
router.post('/uploads', imageUpload, async (req, res) => {
  res.status(201).json({ url: await saveImage(req.file, req.query.folder || 'misc', req) });
});

export default router;
