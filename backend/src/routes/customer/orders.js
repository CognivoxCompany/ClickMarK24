import { Router } from 'express';
import { z } from 'zod';
import { ApiError, badRequest, conflict, notFound } from '../../lib/errors.js';
import { checkPaymentSignature, onlinePaymentsEnabled } from '../../lib/razorpay.js';
import { env } from '../../config/env.js';
import { Checkout } from '../../models/Checkout.js';
import { ACTIVE_STATUSES, CANCEL_ON_REQUEST } from '../../lib/orderFlow.js';
import { addressInput, escapeRegex, idParam, validate } from '../../middleware/validate.js';
import { giveBack } from '../../services/stock.js';
import { withoutCommission } from '../../lib/commission.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { buildOrder, markCheckoutFailed, placePaidCheckout, requestCancel, startOnlineCheckout } from '../../services/orders.js';

// The signed-in customer's orders. A customer only ever sees their own (others are a 404).
const router = Router();

const SCOPES = {
  active: ACTIVE_STATUSES,
  completed: ['Delivered'],
  cancelled: ['Cancelled', 'Rejected'],
};

// Order JSON without what the store keeps to itself: commissions, the rider's pay, whose referral code it was.
const forCustomer = (order) => {
  const { riderPayout: _r, referrerId: _f, stockTaken: _s, ...o } = withoutCommission(order.toJSON());
  return o;
};

// canCancel: cancels at once · canRequestCancel: asks the store
const cancelFlags = (o) => ({ canCancel: o.status === 'Placed', canRequestCancel: CANCEL_ON_REQUEST.includes(o.status) && !o.cancelRequest });

// Order JSON for the app, with the delivery partner's name and phone once one is assigned.
const withRider = async (order) => {
  const o = forCustomer(order);
  Object.assign(o, cancelFlags(o));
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

const checkoutBody = z
  .object({
    items: z
      .array(z.object({ productId: z.string().min(1).max(64), qty: z.coerce.number().int().min(1).max(50), size: z.string().trim().max(20).default('') }))
      .max(50)
      .default([]),
    combos: z
      .array(
        z.object({
          comboId: z.string().min(1).max(64),
          qty: z.coerce.number().int().min(1).max(20),
          picks: z.array(z.object({ productId: z.string().min(1).max(64), size: z.string().trim().max(20).default('') })).min(1).max(20),
        }),
      )
      .max(20)
      .default([]),
    couponCode: z.string().trim().max(40).default(''),
    addressId: z.string().max(64).optional(),
    address: addressInput.optional(),
    notes: z.string().trim().max(300).default(''),
  })
  .refine((b) => b.items.length || b.combos.length, { message: 'Your cart is empty', path: ['items'] })
  .refine((b) => b.addressId || b.address, { message: 'Choose a delivery address', path: ['addressId'] });

// The delivery address and contact of a checkout body: a saved address (addressId) or a new one.
const resolveContact = (req) => {
  const { addressId } = req.body;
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
  return { address, customer: { id: req.user._id, name, phone } };
};

// POST /api/customer/orders: Cash on Delivery. Prices, stock, delivery charge and the store rules are all checked
// on the server; prices sent by the app are ignored.
// Body: { items: [{ productId, qty, size? }], combos?: [{ comboId, qty, picks: [{ productId, size? }] }], couponCode?,
// addressId or address: {...}, notes? }
router.post('/', validate({ body: checkoutBody }), async (req, res) => {
  const { address, customer } = resolveContact(req);
  const order = await buildOrder({
    items: req.body.items,
    combos: req.body.combos,
    couponCode: req.body.couponCode,
    user: req.user,
    customer,
    address,
    notes: req.body.notes,
    createdBy: { label: 'Customer', userId: req.user._id },
  });
  res.status(201).json(await withRider(order));
});

// POST /api/customer/orders/online: start a Razorpay payment for this cart (same body as Cash on Delivery).
// The amount is computed here from the database. Returns what the app passes to Razorpay Checkout:
// { checkoutId, keyId, razorpayOrderId, amount (paise), currency, total (rupees), name, phone }
router.post('/online', validate({ body: checkoutBody }), async (req, res) => {
  if (!onlinePaymentsEnabled()) throw new ApiError(503, 'Online payment is not available right now. Please choose Cash on Delivery.');
  const { address, customer } = resolveContact(req);
  const c = await startOnlineCheckout({ ...req.body, user: req.user, customer, address });
  res.status(201).json({
    checkoutId: c._id,
    keyId: env.razorpay.keyId,
    razorpayOrderId: c.razorpayOrderId,
    amount: c.amount,
    currency: 'INR',
    total: c.total,
    name: c.customerName,
    phone: c.phone,
    email: req.user.email || '',
  });
});

// POST /api/customer/orders/online/verify { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Razorpay Checkout's success values. The order is placed only if the signature matches (HMAC-SHA256 with the key
// secret). Calling it again returns the same order.
router.post(
  '/online/verify',
  validate({
    body: z.object({
      razorpay_order_id: z.string().min(1).max(64),
      razorpay_payment_id: z.string().min(1).max(64),
      razorpay_signature: z.string().min(1).max(256),
    }),
  }),
  async (req, res) => {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    const checkout = await Checkout.findOne({ razorpayOrderId: orderId, customerId: req.user._id });
    if (!checkout) throw notFound('Payment');
    if (!checkPaymentSignature({ orderId, paymentId, signature })) {
      throw badRequest('Payment could not be verified. If money was deducted, it will be refunded automatically or the order will appear shortly.');
    }
    if (checkout.razorpayPaymentId && checkout.razorpayPaymentId !== paymentId && checkout.orderId) {
      // Already paid with another payment id (shouldn't happen: Razorpay allows one successful payment per order).
      throw conflict('This order is already paid.');
    }
    const order = await placePaidCheckout(checkout, paymentId);
    res.status(201).json(await withRider(order));
  },
);

// POST /api/customer/orders/online/failed { razorpay_order_id, reason? }: the app reports a failed or cancelled payment.
// Only marks the attempt; the cart stays in the app so the customer can retry or pick Cash on Delivery.
router.post(
  '/online/failed',
  validate({ body: z.object({ razorpay_order_id: z.string().min(1).max(64), reason: z.string().trim().max(300).optional() }) }),
  async (req, res) => {
    const checkout = await Checkout.findOne({ razorpayOrderId: req.body.razorpay_order_id, customerId: req.user._id });
    if (!checkout) throw notFound('Payment');
    await markCheckoutFailed(checkout.razorpayOrderId, req.body.reason || 'Payment failed or cancelled in the app');
    res.json({ ok: true, orderId: checkout.orderId });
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
    res.json({ orders: orders.map((o) => ({ ...forCustomer(o), ...cancelFlags(o) })), total, page, limit });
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
    await giveBack(updated.stockTaken);
    res.json(await withRider(updated));
  },
);

// POST /api/customer/orders/:id/cancel-request { reason? }: the store has accepted it already, so an admin decides.
router.post(
  '/:id/cancel-request',
  validate({ params: idParam, body: z.object({ reason: z.string().trim().max(200).default('') }).default({ reason: '' }) }),
  async (req, res) => {
    res.json(await withRider(await requestCancel(await findMine(req), req.body.reason)));
  },
);

export default router;
