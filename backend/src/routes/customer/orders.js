import { Router } from 'express';
import { z } from 'zod';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { ACTIVE_STATUSES } from '../../lib/orderFlow.js';
import { addressInput, escapeRegex, idParam, validate } from '../../middleware/validate.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { buildOrder } from '../../services/orders.js';

// The signed-in customer's orders. A customer only ever sees their own (others are a 404).
const router = Router();

const SCOPES = {
  active: ACTIVE_STATUSES,
  completed: ['Delivered'],
  cancelled: ['Cancelled', 'Rejected'],
};

// Order JSON for the app, with the delivery partner's name and phone once one is assigned.
const withRider = async (order) => {
  const o = order.toJSON();
  o.canCancel = o.status === 'Placed';
  o.deliveryPerson = null;
  if (o.deliveryPersonId) {
    const d = await User.findById(o.deliveryPersonId, { name: 1, phone: 1 });
    if (d) o.deliveryPerson = { id: d._id, name: d.name, phone: d.phone };
  }
  delete o.deliveryPersonId;
  return o;
};

const findMine = async (req) => {
  const order = await Order.findOne({ _id: req.valid.params.id, customerId: req.user._id });
  if (!order) throw notFound('Order');
  return order;
};

// POST /api/customer/orders: Cash on Delivery. Prices, stock, delivery charge and the store rules are all checked
// on the server; prices sent by the app are ignored.
// Body: { items: [{ productId, qty }], addressId } or { items, address: {...} }, notes?
router.post(
  '/',
  validate({
    body: z
      .object({
        items: z
          .array(z.object({ productId: z.string().min(1).max(64), qty: z.coerce.number().int().min(1).max(50) }))
          .min(1, 'Your cart is empty')
          .max(50),
        addressId: z.string().max(64).optional(),
        address: addressInput.optional(),
        notes: z.string().trim().max(300).default(''),
      })
      .refine((b) => b.addressId || b.address, { message: 'Choose a delivery address', path: ['addressId'] }),
  }),
  async (req, res) => {
    const { items, addressId, notes } = req.body;
    let address = req.body.address;
    if (addressId) {
      const saved = req.user.toJSON().addresses.find((a) => a.id === addressId);
      if (!saved) throw notFound('Address');
      const { isDefault: _d, ...rest } = saved;
      address = rest;
    } else {
      const { isDefault: _d, id: _i, ...rest } = address;
      address = rest;
    }
    const name = address.name || req.user.name;
    const phone = (address.phone || req.user.phone || '').replace(/\D/g, '').slice(-10);
    if (!name) throw badRequest('Add your name to your profile or the address');
    if (!/^\d{10}$/.test(phone)) throw badRequest('Add a 10-digit mobile number to the address');

    const order = await buildOrder({
      items,
      customer: { id: req.user._id, name, phone },
      address,
      notes,
      createdBy: { label: 'Customer', userId: req.user._id },
    });
    res.status(201).json(await withRider(order));
  },
);

// GET /api/customer/orders?scope=all|active|completed|cancelled&q=&page=&limit=
router.get(
  '/',
  validate({
    query: z.object({
      scope: z.enum(['all', 'active', 'completed', 'cancelled']).default('all'),
      q: z.string().trim().max(60).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  async (req, res) => {
    const { scope, q, page, limit } = req.valid.query;
    const filter = { customerId: req.user._id };
    if (scope !== 'all') filter.status = { $in: SCOPES[scope] };
    if (q) {
      const rx = { $regex: escapeRegex(q), $options: 'i' };
      filter.$or = [{ _id: rx }, { 'items.name': rx }];
    }
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter),
    ]);
    // The list has no rider lookup; open the order for that.
    res.json({ orders: orders.map((o) => ({ ...o.toJSON(), canCancel: o.status === 'Placed' })), total, page, limit });
  },
);

// GET /api/customer/orders/:id: details and tracking (status history + delivery partner).
router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await withRider(await findMine(req)));
});

// POST /api/customer/orders/:id/cancel: only while the store hasn't accepted it yet.
router.post(
  '/:id/cancel',
  validate({ params: idParam, body: z.object({ reason: z.string().trim().max(200).optional() }).default({}) }),
  async (req, res) => {
    const order = await findMine(req);
    if (order.status !== 'Placed') {
      throw conflict(`This order is ${order.status} and can't be cancelled now. Please call the store.`, { status: order.status });
    }
    const entry = { status: 'Cancelled', at: new Date(), by: 'Customer', byUserId: req.user._id, note: req.body.reason || 'Cancelled by customer' };
    // Status is part of the query, so a cancel can't race the admin accepting it.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: 'Placed' },
      { $set: { status: 'Cancelled', deliveryPersonId: null }, $push: { history: entry } },
      { returnDocument: 'after' },
    );
    if (!updated) throw conflict('The store has just accepted this order. Please call the store to cancel.');
    res.json(await withRider(updated));
  },
);

export default router;
