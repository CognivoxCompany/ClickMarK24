import { Router } from 'express';
import { z } from 'zod';
import { boolish, escapeRegex, idParam, pagination, validate, patchOf } from '../../middleware/validate.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { imageUpload, saveImage } from '../../lib/upload.js';
import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';
import { productExtras, syncImages } from '../../lib/products.js';
import { User } from '../../models/User.js';
import { noticeTo } from '../../services/notices.js';

const router = Router();

const productBody = z.object({
  name: z.string().trim().min(2).max(80),
  categoryId: z.string().min(1).nullable(),
  price: z.number().min(0).max(100000),
  mrp: z.number().min(0).max(100000).nullable().default(null),
  tag: z.string().trim().max(30).default(''),
  description: z.string().trim().max(1000).default(''),
  ...productExtras,
  sponsored: z.boolean().default(false),
  deliveryIncluded: z.boolean().default(false),
  available: z.boolean().default(true),
  active: z.boolean().default(true),
  vendorId: z.string().min(1).nullable().default(null), // null = Click Mart 24's own product
});

const checkCategory = async (categoryId) => {
  if (categoryId && !(await Category.exists({ _id: categoryId }))) throw badRequest('Category does not exist');
};

const checkVendor = async (vendorId) => {
  if (vendorId && !(await User.exists({ _id: vendorId, role: 'vendor' }))) throw badRequest('Vendor does not exist');
};

// An admin switching a product off (on → off) also stops its vendor from switching it back on;
// an admin switching it on clears that. Saving an already hidden product leaves the flag as it was,
// so editing a product the vendor hid doesn't lock the vendor out.
const adminActiveFields = (body, current) => {
  if (body.active === undefined) return {};
  if (body.active) return { disabledByAdmin: false };
  return current?.active === false ? {} : { disabledByAdmin: true };
};

// Tells the vendor when an admin switched their product off, or back on.
const tellVendor = (p, before) => {
  if (Boolean(p.disabledByAdmin) === Boolean(before.disabledByAdmin)) return null;
  const off = p.disabledByAdmin;
  return noticeTo(p.vendorId, { type: 'product', productId: p._id, title: `${p.name} is switched ${off ? 'off' : 'on'}`, message: off ? 'Click Mart 24 hid this product from customers. Write to us in Support to know more.' : 'Customers can see and order it again.' });
};

// Adds `vendor: { id, name, shopName, active, approval }` (or null) to each product.
const withVendor = async (products) => {
  const list = Array.isArray(products) ? products : [products];
  const ids = [...new Set(list.map((p) => p.vendorId).filter(Boolean))];
  const vendors = ids.length ? await User.find({ _id: { $in: ids } }, { name: 1, shopName: 1, active: 1, approval: 1 }) : [];
  const byId = new Map(vendors.map((v) => [v._id, { id: v._id, name: v.name, shopName: v.shopName, active: v.active, approval: v.approval }]));
  const out = list.map((p) => ({ ...p.toJSON(), vendor: p.vendorId ? byId.get(p.vendorId) || null : null }));
  return Array.isArray(products) ? out : out[0];
};

// "In Stock" with a count of 0 would sell nothing: the count has to be changed first.
const NO_PIECES = 'This product has 0 pieces in stock. Add stock on the Inventory page first.';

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
      vendorId: z.string().optional(), // "none" = Click Mart 24's own products
      sort: z.enum(Object.keys(SORTS)).default('newest'),
      ...pagination,
    }),
  }),
  async (req, res) => {
    const { q, categoryId, available, active, vendorId, sort, page, limit } = req.valid.query;
    const filter = {};
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');
    if (categoryId) filter.categoryId = categoryId === 'none' ? null : categoryId;
    if (available !== undefined) filter.available = available;
    if (active !== undefined) filter.active = active;
    if (vendorId) filter.vendorId = vendorId === 'none' ? null : vendorId;
    const [items, total, totalAll, activeCount, outOfStock] = await Promise.all([
      Product.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
      Product.countDocuments(),
      Product.countDocuments({ active: true }),
      Product.countDocuments({ available: false }),
    ]);
    res.json({ items: await withVendor(items), total, page, limit, stats: { total: totalAll, active: activeCount, outOfStock } });
  },
);

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) throw notFound('Product');
  res.json(await withVendor(p));
});

router.post('/', validate({ body: productBody }), async (req, res) => {
  await checkCategory(req.body.categoryId);
  await checkVendor(req.body.vendorId);
  res.status(201).json(await withVendor(await Product.create({ ...syncImages(req.body), ...adminActiveFields(req.body) })));
});

// PUT /api/admin/products/:id — partial update allowed
router.put('/:id', validate({ params: idParam, body: patchOf(productBody) }), async (req, res) => {
  if (req.body.categoryId !== undefined) await checkCategory(req.body.categoryId);
  if (req.body.vendorId !== undefined) await checkVendor(req.body.vendorId);
  const current = await Product.findById(req.params.id, { active: 1, image: 1, images: 1, stock: 1, available: 1, disabledByAdmin: 1 });
  if (!current) throw notFound('Product');
  if (req.body.available && !current.available && current.stock === 0) throw conflict(NO_PIECES);
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: { ...syncImages(req.body, current), ...adminActiveFields(req.body, current) } }, { returnDocument: 'after', runValidators: true });
  if (!p) throw notFound('Product');
  await tellVendor(p, current);
  res.json(await withVendor(p));
});

// PATCH /api/admin/products/:id/availability  { available }   (In Stock / Out of Stock)
router.patch('/:id/availability', validate({ params: idParam, body: z.object({ available: z.boolean() }) }), async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) throw notFound('Product');
  if (req.body.available && p.stock === 0) throw conflict(NO_PIECES);
  p.available = req.body.available;
  await p.save();
  res.json(p);
});

// PATCH /api/admin/products/:id/stock  { stock: 12 | null }   (Inventory page)
// 0 makes the product Out of Stock, more makes it In Stock, null stops counting.
router.patch('/:id/stock', validate({ params: idParam, body: z.object({ stock: z.number().int().min(0).max(9999).nullable() }) }), async (req, res) => {
  const { stock } = req.body;
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: stock === null ? { stock } : { stock, available: stock > 0 } }, { returnDocument: 'after' });
  if (!p) throw notFound('Product');
  res.json(p);
});

// PATCH /api/admin/products/:id/status  { active }   (enable / disable)
router.patch('/:id/status', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const current = await Product.findById(req.params.id, { active: 1, disabledByAdmin: 1 });
  if (!current) throw notFound('Product');
  const p = await Product.findByIdAndUpdate(req.params.id, { $set: { active: req.body.active, ...adminActiveFields(req.body, current) } }, { returnDocument: 'after' });
  if (!p) throw notFound('Product');
  await tellVendor(p, current);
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
  Object.assign(p, syncImages({ image: await saveImage(req.file, 'products', req) }, p));
  await p.save();
  res.json(p);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Product.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Product');
  res.status(204).end();
});

export default router;
