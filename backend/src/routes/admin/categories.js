import { Router } from 'express';
import { z } from 'zod';
import { boolish, escapeRegex, idParam, validate, patchOf } from '../../middleware/validate.js';
import { notFound } from '../../lib/errors.js';
import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';

const router = Router();

const categoryBody = z.object({
  name: z.string().trim().min(2).max(60),
  emoji: z.string().max(8).default(''),
  image: z.string().max(500).default(''),
  description: z.string().trim().max(300).default(''),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

const withCounts = async (cats) => {
  const rows = await Product.aggregate([{ $group: { _id: '$categoryId', n: { $sum: 1 } } }]);
  const n = Object.fromEntries(rows.map((r) => [r._id, r.n]));
  return cats.map((c) => ({ ...c.toJSON(), productCount: n[c._id] || 0 }));
};

// GET /api/admin/categories?q=&active=true
router.get(
  '/',
  validate({ query: z.object({ q: z.string().trim().max(60).optional(), active: boolish.optional() }) }),
  async (req, res) => {
    const { q, active } = req.valid.query;
    const filter = {};
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');
    if (active !== undefined) filter.active = active;
    const cats = await Category.find(filter).sort({ sortOrder: 1, name: 1 });
    res.json(await withCounts(cats));
  },
);

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw notFound('Category');
  res.json((await withCounts([cat]))[0]);
});

// POST /api/admin/categories — sortOrder defaults to the end of the list
router.post('/', validate({ body: categoryBody }), async (req, res) => {
  const body = { ...req.body };
  if (body.sortOrder === undefined) {
    const last = await Category.findOne().sort({ sortOrder: -1 });
    body.sortOrder = (last?.sortOrder || 0) + 1;
  }
  res.status(201).json(await Category.create(body));
});

// PUT /api/admin/categories/:id — partial update allowed
router.put('/:id', validate({ params: idParam, body: patchOf(categoryBody) }), async (req, res) => {
  const cat = await Category.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!cat) throw notFound('Category');
  res.json(cat);
});

// PATCH /api/admin/categories/:id/status  { active }
router.patch('/:id/status', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const cat = await Category.findByIdAndUpdate(req.params.id, { $set: { active: req.body.active } }, { returnDocument: 'after' });
  if (!cat) throw notFound('Category');
  res.json(cat);
});

// POST /api/admin/categories/reorder  { ids: ["cat-2", "cat-1", ...] } → sortOrder 1, 2, 3...
router.post('/reorder', validate({ body: z.object({ ids: z.array(z.string()).min(1).max(500) }) }), async (req, res) => {
  await Category.bulkWrite(req.body.ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } } })));
  res.json(await Category.find().sort({ sortOrder: 1 }));
});

// DELETE /api/admin/categories/:id — its products stay, with no category (same as the admin UI)
router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Category.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Category');
  const { modifiedCount } = await Product.updateMany({ categoryId: req.params.id }, { $set: { categoryId: null } });
  res.json({ deleted: true, productsUncategorised: modifiedCount });
});

export default router;
