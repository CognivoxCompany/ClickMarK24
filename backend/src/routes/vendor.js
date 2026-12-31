import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { boolish, escapeRegex, idParam, phone10, validate, patchOf } from '../middleware/validate.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { ACTIVE_STATUSES, ORDER_STATUSES } from '../lib/orderFlow.js';
import { imageUpload, saveImage } from '../lib/upload.js';
import { Category } from '../models/Category.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { getSettings } from '../models/Settings.js';
import { productExtras, syncImages } from '../lib/products.js';
import { NO_EARNINGS, rateFor, round2, vendorEarnings } from '../lib/commission.js';
import { newId } from '../models/plugins.js';

// Vendor API: shops / partners selling through Click Mart 24 (the Click Mart 24 Vendor app).
// A vendor manages only their own products and sees only the orders that include them.
// Accounts are added by an admin (Admin → Vendors) or through POST /api/vendor/apply, and only
// approved, active vendors can use the rest of this API.
const router = Router();

// POST /api/vendor/apply  (no sign-in)  { name, shopName, phone, email, area?, message? }
// "Become a vendor" form. Creates a pending vendor; an admin approves it and creates the login.
router.post(
  '/apply',
  validate({
    body: z.object({
      name: z.string().trim().min(2, 'Enter your name').max(80),
      shopName: z.string().trim().min(2, 'Enter your shop name').max(80),
      phone: phone10,
      email: z.email().transform((e) => e.toLowerCase()),
      area: z.string().trim().max(80).default(''),
      message: z.string().trim().max(1000).default(''),
    }),
  }),
  async (req, res) => {
    const { message, ...rest } = req.body;
    if (await User.exists({ email: rest.email, role: { $in: ['admin', 'delivery', 'vendor'] } })) {
      throw conflict('An account with this email already exists. Sign in, or contact Click Mart 24.');
    }
    const v = await User.create({ _id: newId('v'), role: 'vendor', approval: 'pending', loginCreated: false, note: message, ...rest });
    res.status(201).json({ id: v._id, approval: v.approval });
  },
);

router.use(authenticate, requireRole('vendor'));

// GET /api/vendor/me: works for pending / rejected vendors too, so the app can show their status.
router.get('/me', async (req, res) => res.json({ ...req.user.toJSON(), commissionPercent: rateFor(req.user, await getSettings()) }));

// Everything below needs an approved vendor.
router.use((req, _res, next) => {
  if (req.user.approval === 'pending') throw forbidden('Your vendor account is waiting for approval by Click Mart 24.');
  if (req.user.approval !== 'approved') throw forbidden('Your vendor account was not approved. Contact Click Mart 24.');
  next();
});

// PUT /api/vendor/me  { name?, phone?, shopName?, area? }  (email is changed by an admin)
router.put(
  '/me',
  validate({
    body: patchOf(
      z.object({
        name: z.string().trim().min(2).max(80),
        phone: phone10,
        shopName: z.string().trim().min(2).max(80),
        area: z.string().trim().max(80),
      }),
    ),
  }),
  async (req, res) => {
    Object.assign(req.user, req.body);
    await req.user.save();
    res.json(req.user);
  },
);

// GET /api/vendor/summary: numbers for the dashboard.
router.get('/summary', async (req, res) => {
  const me = req.user._id;
  const [products, active, outOfStock, disabledByAdmin, openOrders, totalOrders, earnings, settings] = await Promise.all([
    Product.countDocuments({ vendorId: me }),
    Product.countDocuments({ vendorId: me, active: true }),
    Product.countDocuments({ vendorId: me, available: false }),
    Product.countDocuments({ vendorId: me, disabledByAdmin: true }),
    Order.countDocuments({ vendorIds: me, status: { $in: ACTIVE_STATUSES } }),
    Order.countDocuments({ vendorIds: me }),
    vendorEarnings(Order, [me]),
    getSettings(),
  ]);
  res.json({
    products: { total: products, active, outOfStock, disabledByAdmin },
    orders: { open: openOrders, total: totalOrders },
    // Delivered orders only.
    earnings: { ...(earnings[me] || NO_EARNINGS), commissionPercent: rateFor(req.user, settings) },
  });
});

// GET /api/vendor/categories: enabled categories to pick from.
router.get('/categories', async (_req, res) => {
  res.json(await Category.find({ active: true }, { name: 1, emoji: 1, image: 1, sortOrder: 1 }).sort({ sortOrder: 1, name: 1 }));
});

// ---------- products ----------

const productBody = z.object({
  name: z.string().trim().min(2).max(80),
  categoryId: z.string().min(1, 'Choose a category'),
  price: z.number().min(0).max(100000),
  mrp: z.number().min(0).max(100000).nullable().default(null),
  description: z.string().trim().max(1000).default(''),
  ...productExtras,
  available: z.boolean().default(true),
  active: z.boolean().default(true), // false = hidden from customers
});

const checkCategory = async (categoryId) => {
  if (!(await Category.exists({ _id: categoryId, active: true }))) throw badRequest('Choose a category from the list');
};

const myProduct = async (req) => {
  const p = await Product.findOne({ _id: req.params.id, vendorId: req.user._id });
  if (!p) throw notFound('Product');
  return p;
};

// The vendor app has no stock count: a vendor marking a product with 0 pieces "In Stock" stops the counting.
const uncountIfRestocked = (p) => {
  if (p.isModified('available') && p.available && p.stock === 0) p.stock = null;
};

const ADMIN_OFF = 'Click Mart 24 switched this product off. Contact Click Mart 24 to switch it back on.';

// GET /api/vendor/products?q=&active=&available=
router.get(
  '/products',
  validate({ query: z.object({ q: z.string().trim().max(80).optional(), active: boolish.optional(), available: boolish.optional() }) }),
  async (req, res) => {
    const { q, active, available } = req.valid.query;
    const filter = { vendorId: req.user._id };
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');
    if (active !== undefined) filter.active = active;
    if (available !== undefined) filter.available = available;
    res.json(await Product.find(filter).sort({ createdAt: -1 }));
  },
);

router.get('/products/:id', validate({ params: idParam }), async (req, res) => res.json(await myProduct(req)));

router.post('/products', validate({ body: productBody }), async (req, res) => {
  await checkCategory(req.body.categoryId);
  res.status(201).json(await Product.create({ ...syncImages(req.body), vendorId: req.user._id, disabledByAdmin: false }));
});

// PUT /api/vendor/products/:id: partial update allowed
router.put('/products/:id', validate({ params: idParam, body: patchOf(productBody) }), async (req, res) => {
  const p = await myProduct(req);
  if (req.body.categoryId !== undefined && req.body.categoryId !== p.categoryId) await checkCategory(req.body.categoryId);
  if (req.body.active === true && p.disabledByAdmin) throw conflict(ADMIN_OFF);
  Object.assign(p, syncImages(req.body, p));
  uncountIfRestocked(p);
  await p.save();
  res.json(p);
});

// PATCH /api/vendor/products/:id/status  { active }   (show / hide)
router.patch('/products/:id/status', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const p = await myProduct(req);
  if (req.body.active && p.disabledByAdmin) throw conflict(ADMIN_OFF);
  p.active = req.body.active;
  await p.save();
  res.json(p);
});

// PATCH /api/vendor/products/:id/availability  { available }   (In Stock / Out of Stock)
router.patch('/products/:id/availability', validate({ params: idParam, body: z.object({ available: z.boolean() }) }), async (req, res) => {
  const p = await myProduct(req);
  p.available = req.body.available;
  uncountIfRestocked(p);
  await p.save();
  res.json(p);
});

// POST /api/vendor/uploads  multipart field "image" → { url }   (picture for a product not saved yet)
router.post('/uploads', imageUpload, async (req, res) => {
  res.status(201).json({ url: await saveImage(req.file, 'products', req) });
});

// POST /api/vendor/products/:id/image  multipart field "image" → sets product.image
router.post('/products/:id/image', validate({ params: idParam }), imageUpload, async (req, res) => {
  const p = await myProduct(req);
  Object.assign(p, syncImages({ image: await saveImage(req.file, 'products', req) }, p));
  await p.save();
  res.json(p);
});

// ---------- orders ----------

// What a vendor sees of an order: its status and their own items only (no other vendors' items,
// no customer phone or address: Click Mart 24 handles delivery).
const forVendor = (order, vendorId) => {
  const items = order.items.filter((i) => i.vendorId === vendorId).map((i) => ({ productId: i.productId, name: i.name, size: i.size, comboName: i.comboName || '', price: i.price, qty: i.qty, commission: i.commission || 0 }));
  const amount = round2(items.reduce((s, i) => s + i.price * i.qty, 0));
  const commission = round2(items.reduce((s, i) => s + i.commission, 0));
  return {
    id: order._id,
    status: order.status,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    customerName: order.customerName,
    paymentMethod: order.paymentMethod,
    notes: order.notes,
    items,
    itemCount: items.reduce((s, i) => s + i.qty, 0),
    amount, // value of this vendor's items
    commission, // Click Mart 24's cut
    payable: round2(amount - commission), // what the vendor gets
    history: order.history.map((h) => ({ status: h.status, at: h.at })),
  };
};

// GET /api/vendor/orders?scope=active|all&status=&page=&limit=   newest first
router.get(
  '/orders',
  validate({
    query: z.object({
      scope: z.enum(['active', 'all']).default('all'),
      status: z.enum(ORDER_STATUSES).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }),
  }),
  async (req, res) => {
    const { scope, status, page, limit } = req.valid.query;
    const filter = { vendorIds: req.user._id };
    if (status) filter.status = status;
    else if (scope === 'active') filter.status = { $in: ACTIVE_STATUSES };
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter),
    ]);
    res.json({ items: orders.map((o) => forVendor(o, req.user._id)), total, page, limit });
  },
);

router.get('/orders/:id', validate({ params: idParam }), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, vendorIds: req.user._id });
  if (!order) throw notFound('Order');
  res.json(forVendor(order, req.user._id));
});

export default router;
