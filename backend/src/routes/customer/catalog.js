import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import { escapeRegex, idParam, validate } from '../../middleware/validate.js';
import { Banner } from '../../models/Banner.js';
import { liveCombos } from '../../services/combos.js';
import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';
import { Review } from '../../models/Review.js';
import { getSettings } from '../../models/Settings.js';
import { deliveryFee } from '../../lib/charges.js';
import { onlinePaymentsEnabled } from '../../lib/razorpay.js';
import { visibleVendorFilter } from '../../lib/vendors.js';

// Public catalog: only enabled categories and enabled products in them (and only from vendors that are switched on).
const router = Router();

const activeCategoryIds = async () => (await Category.find({ active: true }, { _id: 1 })).map((c) => c._id);

// GET /api/customer/store: what the app needs before checkout (no private admin fields).
router.get('/store', async (_req, res) => {
  const s = await getSettings();
  const included = s.deliveryChargeMode === 'included';
  const { cod, online } = s.enabledPaymentMethods;
  res.json({
    storeName: s.storeName,
    logo: s.logo,
    phone: s.phone,
    address: s.address,
    isOpen: s.isOpen,
    openingTime: s.openingTime,
    closingTime: s.closingTime,
    minOrderValue: s.minOrderValue,
    minOrderSlabs: s.minOrderSlabs,
    // 0 when prices include delivery, so older app versions don't add it either. With distance rows this is the
    // nearest one, for older versions and addresses without a location; newer versions use the rows.
    deliveryCharge: included ? 0 : deliveryFee(s, null, 'COD'),
    deliveryChargeSlabs: included || !s.isDeliveryChargeEnabled ? [] : s.deliveryChargeSlabs,
    deliveryChargeMode: s.deliveryChargeMode,
    freeDeliveryAbove: s.freeDeliveryAbove,
    deliveryRadiusKm: s.storeLat != null && s.storeLng != null ? s.deliveryRadiusKm : 0,
    storeLat: s.storeLat,
    storeLng: s.storeLng,
    surcharges: s.surcharges,
    paymentMethods: [...(cod ? ['COD'] : []), ...(online && onlinePaymentsEnabled() ? ['Online'] : [])],
  });
});

// GET /api/customer/categories: with the number of products in each.
router.get('/categories', async (_req, res) => {
  const cats = await Category.find({ active: true }).sort({ sortOrder: 1, name: 1 });
  const counts = await Product.aggregate([
    { $match: { active: true, categoryId: { $in: cats.map((c) => c._id) }, ...(await visibleVendorFilter()) } },
    { $group: { _id: '$categoryId', n: { $sum: 1 } } },
  ]);
  const byId = new Map(counts.map((c) => [c._id, c.n]));
  res.json(cats.map((c) => ({ ...c.toJSON(), productCount: byId.get(c._id) || 0 })));
});

// GET /api/customer/products?categoryId=&q=&inStock=true&sort=popular|price_asc|price_desc|name
router.get(
  '/products',
  validate({
    query: z.object({
      categoryId: z.string().max(64).optional(),
      q: z.string().trim().max(80).optional(),
      inStock: z.enum(['true', 'false']).optional(),
      sort: z.enum(['popular', 'price_asc', 'price_desc', 'name']).default('popular'),
    }),
  }),
  async (req, res) => {
    const { categoryId, q, inStock, sort } = req.valid.query;
    const cats = await activeCategoryIds();
    const filter = { active: true, ...(await visibleVendorFilter()), categoryId: categoryId ? (cats.includes(categoryId) ? categoryId : '__none__') : { $in: cats } };
    if (q) filter.$or = [{ name: { $regex: escapeRegex(q), $options: 'i' } }, { description: { $regex: escapeRegex(q), $options: 'i' } }];
    if (inStock === 'true') filter.available = true;
    const order = { popular: { sponsored: -1, available: -1, createdAt: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 }, name: { name: 1 } }[sort];
    res.json(await Product.find(filter).sort(order));
  },
);

// GET /api/customer/products/:id: the product plus up to 6 others from its category.
router.get('/products/:id', validate({ params: idParam }), async (req, res) => {
  const vendorOk = await visibleVendorFilter();
  const p = await Product.findOne({ _id: req.valid.params.id, active: true, ...vendorOk });
  if (!p || !(await activeCategoryIds()).includes(p.categoryId)) throw notFound('Product');
  const related = await Product.find({ active: true, ...vendorOk, categoryId: p.categoryId, _id: { $ne: p._id } })
    .sort({ available: -1 })
    .limit(6);
  res.json({ ...p.toJSON(), related });
});

// GET /api/customer/products/:id/reviews: the newest 50, with the first name only
router.get('/products/:id/reviews', validate({ params: idParam }), async (req, res) => {
  const list = await Review.find({ productId: req.valid.params.id, hidden: false }).sort({ createdAt: -1 }).limit(50);
  res.json(list.map((r) => ({ id: r._id, name: r.customerName.split(' ')[0] || 'Customer', rating: r.rating, text: r.text, createdAt: r.createdAt })));
});

// GET /api/customer/banners: pictures for the home screen, in order.
router.get('/banners', async (_req, res) => {
  const cats = await activeCategoryIds();
  const banners = await Banner.find({ active: true }).sort({ displayOrder: 1, createdAt: -1 });
  res.json(banners.map((b) => ({ id: b._id, image: b.image, categoryId: cats.includes(b.categoryId) ? b.categoryId : null })));
});

// GET /api/customer/combos: running combo offers that still have enough products to pick from.
router.get('/combos', async (_req, res) => {
  const offers = await liveCombos();
  const sellable = await Product.find(
    { _id: { $in: offers.flatMap((o) => o.productIds) }, active: true, available: true, categoryId: { $in: [null, ...(await activeCategoryIds())] }, ...(await visibleVendorFilter()) },
    { _id: 1 },
  );
  const ok = new Set(sellable.map((p) => p._id));
  res.json(
    offers
      .map(({ _id, title, price, pickCount, image, productIds, endDate }) => ({ id: _id, title, price, pickCount, image, endDate, productIds: productIds.filter((x) => ok.has(x)) }))
      .filter((o) => o.productIds.length >= o.pickCount),
  );
});

export default router;
