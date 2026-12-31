import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { applyCoupon, couponsFor, referralFor } from '../../services/coupons.js';

const router = Router();

// GET /api/customer/coupons: the ones I can still use
router.get('/', async (req, res) => res.json(await couponsFor(req.user)));

// GET /api/customer/coupons/referral → { enabled, code, friendGets, youGet }
router.get('/referral', async (req, res) => res.json(await referralFor(req.user)));

// POST /api/customer/coupons/check  { code, subtotal }: is it valid for me, and what does it take off?
// Only for showing the discount: the order endpoints check the code again on the real prices.
router.post(
  '/check',
  validate({ body: z.object({ code: z.string().trim().min(1, 'Enter a coupon code').max(40), subtotal: z.number().min(0).max(10000000) }) }),
  async (req, res) => {
    const { referrerId: _r, ...coupon } = await applyCoupon(req.body.code, req.user, req.body.subtotal);
    res.json(coupon);
  },
);

export default router;
