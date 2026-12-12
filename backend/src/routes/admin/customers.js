import { Router } from 'express';
import { z } from 'zod';
import { addressInput, boolish, escapeRegex, idParam, normaliseAddresses, optionalEmail, pagination, validate } from '../../middleware/validate.js';
import { notFound } from '../../lib/errors.js';
import { startOfStoreDay, addDays } from '../../lib/time.js';
import { User } from '../../models/User.js';
import { Order } from '../../models/Order.js';
import { newId } from '../../models/plugins.js';

const router = Router();

// Orders count and spending (Rejected / Cancelled orders don't count as spending).
const orderStats = async (customerIds) => {
  const rows = await Order.aggregate([
    { $match: { customerId: { $in: customerIds } } },
    {
      $group: {
        _id: '$customerId',
        orders: { $sum: 1 },
        spent: { $sum: { $cond: [{ $in: ['$status', ['Rejected', 'Cancelled']] }, 0, '$total'] } },
        lastOrderAt: { $max: '$createdAt' },
      },
    },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id, r]));
};

const JOINED = { today: 0, '7d': -6, '30d': -29 };

// GET /api/admin/customers?q=&active=&joined=all|today|7d|30d&page=&limit=
router.get(
  '/',
  validate({
    query: z.object({
      q: z.string().trim().max(80).optional(), // name or mobile number
      active: boolish.optional(),
      joined: z.enum(['all', 'today', '7d', '30d']).default('all'),
      ...pagination,
    }),
  }),
  async (req, res) => {
    const { q, active, joined, page, limit } = req.valid.query;
    const filter = { role: 'customer' };
    if (q) {
      const digits = q.replace(/\D/g, '');
      filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, ...(digits.length >= 3 ? [{ phone: new RegExp(digits) }] : [])];
    }
    if (active !== undefined) filter.active = active;
    if (joined !== 'all') filter.joinedAt = { $gte: addDays(startOfStoreDay(), JOINED[joined]) };

    const [users, total, all, activeCount, newCount] = await Promise.all([
      User.find(filter).sort({ joinedAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'customer', active: true }),
      User.countDocuments({ role: 'customer', joinedAt: { $gte: addDays(startOfStoreDay(), -29) } }),
    ]);
    const stats = await orderStats(users.map((u) => u._id));
    res.json({
      items: users.map((u) => ({
        ...u.toJSON(),
        orderCount: stats[u._id]?.orders || 0,
        totalSpent: stats[u._id]?.spent || 0,
        lastOrderAt: stats[u._id]?.lastOrderAt || null,
      })),
      total,
      page,
      limit,
      stats: { total: all, active: activeCount, newLast30Days: newCount },
    });
  },
);

// GET /api/admin/customers/:id — profile, addresses, orders
router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const customer = await User.findOne({ _id: req.params.id, role: 'customer' });
  if (!customer) throw notFound('Customer');
  const orders = await Order.find({ customerId: customer._id }).sort({ createdAt: -1 });
  const counted = orders.filter((o) => !['Rejected', 'Cancelled'].includes(o.status));
  const spent = counted.reduce((s, o) => s + o.total, 0);
  res.json({
    customer,
    orders,
    stats: { orderCount: orders.length, totalSpent: spent, avgOrderValue: counted.length ? Math.round((spent / counted.length) * 100) / 100 : 0 },
  });
});

// PUT /api/admin/customers/:id  { name?, email?, addresses? }   (one address isDefault; else the first)
router.put(
  '/:id',
  validate({
    params: idParam,
    body: z.object({
      name: z.string().trim().min(2).max(80).optional(),
      email: optionalEmail,
      addresses: z.array(addressInput).max(10).optional(),
    }),
  }),
  async (req, res) => {
    const customer = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!customer) throw notFound('Customer');
    const { addresses, ...rest } = req.body;
    Object.assign(customer, rest);
    if (addresses) customer.addresses = normaliseAddresses(addresses, newId);
    await customer.save();
    res.json(customer);
  },
);

// PATCH /api/admin/customers/:id/block  { blocked: true|false }
router.patch('/:id/block', validate({ params: idParam, body: z.object({ blocked: z.boolean() }) }), async (req, res) => {
  const customer = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'customer' },
    { $set: { active: !req.body.blocked } },
    { returnDocument: 'after' },
  );
  if (!customer) throw notFound('Customer');
  res.json(customer);
});

export default router;
