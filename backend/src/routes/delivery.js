import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { escapeRegex, idParam, validate } from '../middleware/validate.js';
import { notFound } from '../lib/errors.js';
import { ACTIVE_STATUSES } from '../lib/orderFlow.js';
import { addDays, startOfStoreDay, storeDayKey } from '../lib/time.js';
import { env } from '../config/env.js';
import { withoutCommission } from '../lib/commission.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { getSettings } from '../models/Settings.js';
import { changeStatus } from '../services/orders.js';
import support from './shared/support.js';
import notifications from './shared/notifications.js';

// Delivery partner API (screens D1–D4, DeliveryBoy_Ui mockups).
// Every route only sees orders assigned to the signed-in delivery person.
const router = Router();
router.use(authenticate, requireRole('delivery'));
router.use('/support', support); // chat with the admin
router.use('/notifications', notifications); // new orders, cancellations, announcements

// Open orders the rider hasn't picked up yet: shown as "Assigned" / "New" on the dashboard.
const ASSIGNED_STATUSES = ['Placed', 'Accepted', 'Preparing'];

// Matches orders delivered inside [from, to) by the time of their "Delivered" history entry
// (not the order date, so an order placed last night and delivered this morning counts today).
const deliveredBetween = (from, to) => ({
  status: 'Delivered',
  history: { $elemMatch: { status: 'Delivered', at: { $gte: from, ...(to ? { $lt: to } : {}) } } },
});

const deliveredAt = (order) => order.history.findLast((h) => h.status === 'Delivered')?.at || order.createdAt;

// Store-local midnight of a "YYYY-MM-DD" day, as a UTC Date.
const storeDayStart = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) - env.tzOffsetMinutes * 60 * 1000);

// GET /api/delivery/me
router.get('/me', (req, res) => res.json(req.user));

// PATCH /api/delivery/me/online  { online: true | false }
// Online / Offline switch on the dashboard. The admin can see it on the delivery staff list.
router.patch('/me/online', validate({ body: z.object({ online: z.boolean() }) }), async (req, res) => {
  const me = await User.findByIdAndUpdate(req.user._id, { $set: { online: req.body.online } }, { returnDocument: 'after' });
  res.json(me);
});

// GET /api/delivery/summary
// Numbers for the dashboard tiles ("Today's Overview") and the Delivered History stats.
router.get('/summary', async (req, res) => {
  const me = req.user._id;
  const today = startOfStoreDay();
  const [active, todayDone, allDone] = await Promise.all([
    Order.aggregate([
      { $match: { deliveryPersonId: me, status: { $in: ACTIVE_STATUSES } } },
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { deliveryPersonId: me, ...deliveredBetween(today, addDays(today, 1)) } },
      { $group: { _id: null, n: { $sum: 1 }, cod: { $sum: { $cond: [{ $eq: ['$paymentMethod', 'Online'] }, 0, '$total'] } }, earned: { $sum: '$riderPayout' } } },
    ]),
    Order.aggregate([
      { $match: { deliveryPersonId: me, status: 'Delivered' } },
      { $group: { _id: null, n: { $sum: 1 }, earned: { $sum: '$riderPayout' } } },
    ]),
  ]);
  const count = (statuses) => active.filter((a) => statuses.includes(a._id)).reduce((s, a) => s + a.n, 0);

  res.json({
    date: storeDayKey(today),
    online: Boolean(req.user.online),
    active: {
      total: count(ACTIVE_STATUSES), // "Assigned Orders" tab: everything still open
      assigned: count(ASSIGNED_STATUSES), // not picked up yet ("New")
      pickedUp: count(['Picked Up']),
      outForDelivery: count(['Out for Delivery']),
    },
    today: { delivered: todayDone[0]?.n || 0, codCollected: todayDone[0]?.cod || 0, earnings: todayDone[0]?.earned || 0 },
    totalDelivered: allDone[0]?.n || 0,
    totalEarnings: allDone[0]?.earned || 0,
  });
});

// GET /api/delivery/orders?scope=active
//   Open orders assigned to me, oldest first. Optional `status` = Picked Up | Out for Delivery for the tabs.
// GET /api/delivery/orders?scope=history&days=30 | &date=YYYY-MM-DD, &q=
//   My delivered orders, newest delivery first, each with `deliveredAt`.
//   `date` (a store-local day) wins over `days`. `q` matches order ID, customer name or phone.
router.get(
  '/orders',
  validate({
    query: z.object({
      scope: z.enum(['active', 'history']).default('active'),
      status: z.enum(ACTIVE_STATUSES).optional(),
      days: z.coerce.number().int().min(1).max(365).default(30),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
        .optional(),
      q: z.string().trim().max(60).optional(),
    }),
  }),
  async (req, res) => {
    const { scope, status, days, date, q } = req.valid.query;
    const filter = { deliveryPersonId: req.user._id };

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ _id: rx }, { customerName: rx }, { phone: rx }];
    }

    if (scope === 'active') {
      filter.status = status || { $in: ACTIVE_STATUSES };
      return res.json((await Order.find(filter).sort({ createdAt: 1 })).map((o) => withoutCommission(o.toJSON())));
    }

    const from = date ? storeDayStart(date) : addDays(startOfStoreDay(), -(days - 1));
    Object.assign(filter, deliveredBetween(from, date ? addDays(from, 1) : null));
    const orders = await Order.find(filter);
    res.json(
      orders
        .map((o) => ({ ...withoutCommission(o.toJSON()), deliveredAt: deliveredAt(o) }))
        .sort((a, b) => b.deliveredAt - a.deliveredAt),
    );
  },
);

// GET /api/delivery/orders/:id
// The order plus the customer's phone, the store's pickup details, and each item's picture, category and vendor
// (the shop it comes from; null = Click Mart 24's own).
router.get('/orders/:id', validate({ params: idParam }), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, deliveryPersonId: req.user._id });
  if (!order) throw notFound('Order');

  const products = await Product.find({ _id: { $in: order.items.map((i) => i.productId) } }, { image: 1, categoryId: 1 });
  const categoryIds = [...new Set(products.map((p) => p.categoryId).filter(Boolean))];
  const [categories, settings, customer, vendors] = await Promise.all([
    Category.find({ _id: { $in: categoryIds } }, { name: 1, emoji: 1 }),
    getSettings(),
    order.customerId ? User.findById(order.customerId, { name: 1, phone: 1 }) : null,
    User.find({ _id: { $in: order.vendorIds }, role: 'vendor' }, { name: 1, shopName: 1, phone: 1, area: 1 }),
  ]);
  const shop = (id) => {
    const v = vendors.find((x) => x._id === id);
    return v ? { id: v._id, shopName: v.shopName || v.name, phone: v.phone, area: v.area } : null;
  };

  const items = order.items.map((i) => {
    const product = products.find((p) => p._id === i.productId);
    const category = categories.find((c) => c._id === product?.categoryId);
    return {
      ...withoutCommission({ items: [i.toObject()] }).items[0],
      image: product?.image || '',
      category: category ? { id: category._id, name: category.name, emoji: category.emoji } : null,
      vendor: i.vendorId ? shop(i.vendorId) : null,
    };
  });

  res.json({
    order: withoutCommission(order.toJSON()),
    items,
    customer,
    pickup: { storeName: settings.storeName, phone: settings.phone, address: settings.address },
    vendors: order.vendorIds.map(shop).filter(Boolean),
    codAmount: order.paymentMethod === 'Online' ? 0 : order.total, // nothing to collect for prepaid orders
    deliveredAt: order.status === 'Delivered' ? deliveredAt(order) : null,
  });
});

// PATCH /api/delivery/orders/:id/status  { status: "Picked Up" | "Out for Delivery" | "Delivered", note? }
// Allowed: Preparing → Picked Up → Out for Delivery → Delivered (lib/orderFlow.js). Anything else is 409.
router.patch(
  '/orders/:id/status',
  validate({
    params: idParam,
    body: z.object({ status: z.enum(['Picked Up', 'Out for Delivery', 'Delivered']), note: z.string().trim().max(300).optional() }),
  }),
  async (req, res) => {
    res.json(withoutCommission((await changeStatus(req.params.id, req.body.status, req.user, req.body.note)).toJSON()));
  },
);

export default router;
