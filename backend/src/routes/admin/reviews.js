import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import { escapeRegex, idParam, pagination, validate } from '../../middleware/validate.js';
import { Review } from '../../models/Review.js';
import { refreshRating } from '../../services/reviews.js';

const router = Router();

// GET /api/admin/reviews?q=&rating=1..5&page=&limit=
// → { items, total, page, limit, counts: { 1..5 }, average }   (counts and average ignore the rating filter)
router.get('/', validate({ query: z.object({ q: z.string().trim().max(100).optional(), rating: z.coerce.number().int().min(1).max(5).optional(), ...pagination }) }), async (req, res) => {
  const { q, rating, page, limit } = req.valid.query;
  const base = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q.replace(/^#/, '')), 'i');
    base.$or = [{ customerName: rx }, { productName: rx }, { text: rx }, { orderId: rx }];
  }
  const filter = rating ? { ...base, rating } : base;
  const [items, total, rows] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Review.countDocuments(filter),
    Review.aggregate([{ $match: base }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ]);
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rows.forEach((r) => (counts[r._id] = r.n));
  const all = rows.reduce((s, r) => s + r.n, 0);
  res.json({ items, total, page, limit, counts, average: all ? Math.round((rows.reduce((s, r) => s + r._id * r.n, 0) / all) * 10) / 10 : 0 });
});

// PATCH /api/admin/reviews/:id  { hidden }
router.patch('/:id', validate({ params: idParam, body: z.object({ hidden: z.boolean() }) }), async (req, res) => {
  const r = await Review.findByIdAndUpdate(req.params.id, { $set: { hidden: req.body.hidden } }, { returnDocument: 'after' });
  if (!r) throw notFound('Review');
  await refreshRating(r.productId);
  res.json(r);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Review.findByIdAndDelete(req.params.id);
  if (!r) throw notFound('Review');
  await refreshRating(r.productId);
  res.status(204).end();
});

export default router;
