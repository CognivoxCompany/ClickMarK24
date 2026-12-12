import { Router } from 'express';
import { z } from 'zod';
import { escapeRegex, idParam, pagination, validate } from '../../middleware/validate.js';
import { notFound } from '../../lib/errors.js';
import { namedRange } from '../../lib/time.js';
import { ENQUIRY_STATUSES, Enquiry } from '../../models/Enquiry.js';

const router = Router();

// GET /api/admin/enquiries?status=New&city=&q=&date=all|today|7d|30d
router.get(
  '/',
  validate({
    query: z.object({
      status: z.enum(ENQUIRY_STATUSES).optional(),
      city: z.string().trim().max(80).optional(),
      q: z.string().trim().max(80).optional(), // name, mobile number or city
      date: z.enum(['all', 'today', 'yesterday', '7d', '30d']).default('all'),
      ...pagination,
    }),
  }),
  async (req, res) => {
    const { status, city, q, date, page, limit } = req.valid.query;
    const base = {};
    if (city) base.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      base.$or = [{ name: rx }, { phone: rx }, { city: rx }];
    }
    const range = namedRange(date);
    if (range) base.createdAt = { $gte: range.from, $lt: range.to };
    const filter = status ? { ...base, status } : base;

    const [items, total, rows] = await Promise.all([
      Enquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Enquiry.countDocuments(filter),
      Enquiry.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    const counts = { New: 0, Contacted: 0, Closed: 0 };
    rows.forEach((r) => (counts[r._id] = r.n));
    res.json({ items, total, page, limit, counts: { total: counts.New + counts.Contacted + counts.Closed, ...counts } });
  },
);

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const e = await Enquiry.findById(req.params.id);
  if (!e) throw notFound('Enquiry');
  res.json(e);
});

// PATCH /api/admin/enquiries/:id  { status?, notes? }
router.patch(
  '/:id',
  validate({ params: idParam, body: z.object({ status: z.enum(ENQUIRY_STATUSES).optional(), notes: z.string().max(2000).optional() }) }),
  async (req, res) => {
    const e = await Enquiry.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after' });
    if (!e) throw notFound('Enquiry');
    res.json(e);
  },
);

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Enquiry.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Enquiry');
  res.status(204).end();
});

export default router;
