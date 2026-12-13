import { Router } from 'express';
import { z } from 'zod';
import { boolish, escapeRegex, idParam, pagination, validate, patchOf } from '../../middleware/validate.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { imageUpload, saveImage } from '../../lib/upload.js';
import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';

const router = Router();

const productBody = z.object({
  name: z.string().trim().min(2).max(80),
  categoryId: z.string().min(1).nullable(),
  price: z.number().min(0).max(100000),
  mrp: z.number().min(0).max(100000).nullable().default(null),
  tag: z.string().trim().max(30).default(''),
  description: z.string().trim().max(1000).default(''),
  image: z.string().max(500).default(''),
  available: z.boolean().default(true),
  active: z.boolean().default(true),
});

const checkCategory = async (categoryId) => {
  if (categoryId && !(await Category.exists({ _id: categoryId }))) throw badRequest('Category does not exist');
};

const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 }, name: { name: 1 } };

// GET /api/admin/products?q=&categoryId=&available=&active=&sort=&page=&limit=
router.get(
  '/',
  validate({
    query: z.object({
      q: z.string().trim().max(80).optional(),
      categoryId: z.string().optional(), // "none" = uncategorised
      available: boolish.optional(),
      active: boolish.optional(),
      sort: z.enum(Object.keys(SORTS)).default('newest'),
      ...pagination,
    }),
  }),
  async (req, res) => {
    const { q, categoryId, available, active, sort, page, limit } = req.valid.query;
    const filter = {};
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');
    if (categoryId) filter.categoryId = categoryId === 'none' ? null : categoryId;
    if (available !== undefined) filter.available = available;
    if (active !== undefined) filter.active = active;
    const [items, total, totalAll, activeCount, outOfStock] = await Promise.all([
      Product.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
      Product.countDocuments(),
      Product.countDocuments({ active: true }),
      Product.countDocuments({ available: false }),
    ]);
    res.json({ items, total, page, limit, stats: { total: totalAll, active: activeCount, outOfStock } });
  },
);

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) throw notFound('Product');
  res.json(p);
});

router.post('/', validate({ body: productBody }), async (req, res) => {
  await checkCategory(req.body.categoryId);
  res.status(201).json(await Product.create(req.body));
});

// PUT /api/admin/products/:id — partial update allowed
router.put('/:id', validate({ params: idParam, body: patchOf(productBody) }), async (req, res) => {
  if (req.body.categoryId !== undefined) await checkCategory(req.body.categoryId);
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!p) throw notFound('Product');
  res.json(p);
});

// PATCH /api/admin/products/:id/availability  { available }   (In Stock / Out of Stock)
router.patch('/:id/availability', validate({ params: idParam, body: z.object({ available: z.boolean() }) }), async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: { available: req.body.available } }, { returnDocument: 'after' });
  if (!p) throw notFound('Product');
  res.json(p);
});

// PATCH /api/admin/products/:id/status  { active }   (enable / disable)
router.patch('/:id/status', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: { active: req.body.active } }, { returnDocument: 'after' });
  if (!p) throw notFound('Product');
  res.json(p);
});

// POST /api/admin/products/:id/duplicate
router.post('/:id/duplicate', validate({ params: idParam }), async (req, res) => {
  const p = await Product.findById(req.params.id).lean();
  if (!p) throw notFound('Product');
  const { _id, createdAt, updatedAt, __v, ...rest } = p;
  res.status(201).json(await Product.create({ ...rest, name: `${p.name} (copy)` }));
});

// POST /api/admin/products/:id/image  multipart field "image" → sets product.image
router.post('/:id/image', validate({ params: idParam }), imageUpload, async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) throw notFound('Product');
  p.image = await saveImage(req.file, 'products', req);
  await p.save();
  res.json(p);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Product.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Product');
  res.status(204).end();
});

export default router;
