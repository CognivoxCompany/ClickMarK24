import { Router } from 'express';
import { z } from 'zod';
import { idParam, validate } from '../../middleware/validate.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { pushToAllCustomers } from '../../lib/push.js';
import { storeDayKey } from '../../lib/time.js';
import { Coupon, DISCOUNT_TYPES } from '../../models/Coupon.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { BIRTHDAY, cleanCode } from '../../services/coupons.js';

const router = Router();

const couponBody = z
  .object({
    title: z.string().trim().min(2, 'Enter a title').max(80),
    code: z.string().transform(cleanCode).pipe(z.string().regex(/^[A-Z0-9_-]{3,30}$/, 'Use 3 to 30 letters and numbers')),
    discountType: z.enum(DISCOUNT_TYPES).default('percentage'),
    discountValue: z.number().int('Use a whole number').min(1, 'Enter the discount').max(100000),
    minimumOrder: z.number().int('Use whole rupees').min(0).max(100000).default(0),
    expiryDate: z.iso.date('Choose the last valid date'),
    active: z.boolean().default(true),
    notify: z.boolean().default(false), // send a push notification to every customer
  })
  .refine((c) => c.discountType !== 'percentage' || c.discountValue <= 100, { message: 'A percentage discount can be at most 100', path: ['discountValue'] });

// GET /api/admin/coupons: without the personal referral rewards. usedCount = orders not cancelled or rejected.
router.get('/', async (_req, res) => {
  const coupons = await Coupon.find({ userId: null }).sort({ createdAt: -1 });
  const uses = await Order.aggregate([
    { $match: { couponCode: { $in: coupons.map((c) => c.code) }, status: { $nin: ['Cancelled', 'Rejected'] } } },
    { $group: { _id: '$couponCode', n: { $sum: 1 } } },
  ]);
  const n = new Map(uses.map((u) => [u._id, u.n]));
  res.json(coupons.map((c) => ({ ...c.toJSON(), usedCount: n.get(c.code) || 0 })));
});

router.post('/', validate({ body: couponBody }), async (req, res) => {
  const { notify, ...body } = req.body;
  if (body.expiryDate < storeDayKey(new Date())) throw badRequest('The last valid date is in the past');
  const taken = body.code === BIRTHDAY || (await Coupon.exists({ code: body.code })) || (await User.exists({ referralCode: body.code }));
  if (taken) throw conflict(`The code ${body.code} is already in use`);
  const c = await Coupon.create(body);
  if (notify && c.active) {
    const off = c.discountType === 'percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`;
    // In the background: the response doesn't wait for Firebase.
    pushToAllCustomers({
      title: c.title,
      body: `Use code ${c.code} to get ${off} off${c.minimumOrder ? ` on orders above ₹${c.minimumOrder}` : ''}.`,
      data: { type: 'coupon', code: c.code },
    });
  }
  res.status(201).json({ ...c.toJSON(), usedCount: 0 });
});

// PATCH /api/admin/coupons/:id  { active }   (pause / resume)
router.patch('/:id', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const c = await Coupon.findByIdAndUpdate(req.params.id, { $set: { active: req.body.active } }, { returnDocument: 'after' });
  if (!c) throw notFound('Coupon');
  res.json(c);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Coupon.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Coupon');
  res.status(204).end();
});

export default router;
