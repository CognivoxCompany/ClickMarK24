import { Router } from 'express';
import { z } from 'zod';
import { addressInput, escapeRegex, idParam, pagination, phone10, validate } from '../../middleware/validate.js';
import { ORDER_STATUSES } from '../../lib/orderFlow.js';
import { namedRange } from '../../lib/time.js';
import { conflict, notFound } from '../../lib/errors.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { assignDelivery, buildOrder, changeStatus, declineCancel, markRefunded } from '../../services/orders.js';

const router = Router();

const statusList = z
  .string()
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(z.enum(ORDER_STATUSES)));

const listQuery = z.object({
  status: statusList.optional(), // "Placed" or "Placed,Accepted"
  date: z.enum(['all', 'today', 'yesterday', '7d', '30d']).optional(),
  from: z.coerce.date().optional(), // ISO date/time, inclusive
  to: z.coerce.date().optional(), // ISO date/time, exclusive
  q: z.string().trim().max(100).optional(), // order ID, customer name or phone
  customerId: z.string().optional(),
  deliveryPersonId: z.string().optional(), // "none" = unassigned
  sort: z.enum(['newest', 'oldest', 'amount_desc', 'amount_asc']).default('newest'),
  ...pagination,
});

const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, amount_desc: { total: -1 }, amount_asc: { total: 1 } };

// GET /api/admin/orders
router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { status, date, from, to, q, customerId, deliveryPersonId, sort, page, limit } = req.valid.query;

  const base = {};
  const range = date && date !== 'all' ? namedRange(date) : null;
  if (range || from || to) {
    base.createdAt = {};
    if (range?.from || from) base.createdAt.$gte = from || range.from;
    if (range?.to || to) base.createdAt.$lt = to || range.to;
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q.replace(/^#/, '')), 'i');
    const digits = q.replace(/\D/g, '');
    base.$or = [{ _id: rx }, { customerName: rx }, ...(digits.length >= 3 ? [{ phone: new RegExp(digits) }] : [])];
  }
  if (customerId) base.customerId = customerId;
  if (deliveryPersonId) base.deliveryPersonId = deliveryPersonId === 'none' ? null : deliveryPersonId;

  const filter = status?.length ? { ...base, status: { $in: status } } : base;

  const [items, total, countRows] = await Promise.all([
    Order.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
    // Counts per status for the status tabs, using every filter except status.
    Order.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  countRows.forEach((r) => (counts[r._id] = r.n));

  res.json({ items, total, page, limit, counts });
});

// GET /api/admin/orders/:id — order + customer + delivery person
router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw notFound('Order');
  const [customer, deliveryPerson] = await Promise.all([
    order.customerId ? User.findById(order.customerId, { name: 1, phone: 1, email: 1, addresses: 1, active: 1, joinedAt: 1 }) : null,
    order.deliveryPersonId ? User.findById(order.deliveryPersonId, { name: 1, phone: 1, email: 1, area: 1, active: 1 }) : null,
  ]);
  res.json({ order, customer, deliveryPerson });
});

// POST /api/admin/orders — phone / walk-in order entered by the admin
const createBody = z.object({
  customerId: z.string().optional(),
  customerName: z.string().trim().min(2).max(80),
  phone: phone10,
  address: addressInput,
  notes: z.string().trim().max(500).default(''),
  items: z.array(z.object({ productId: z.string(), qty: z.number().int().min(1).max(50), size: z.string().trim().max(20).default('') })).min(1).max(50),
});
router.post('/', validate({ body: createBody }), async (req, res) => {
  const b = req.body;
  if (b.customerId && !(await User.exists({ _id: b.customerId, role: 'customer' }))) throw notFound('Customer');
  const order = await buildOrder({
    items: b.items,
    customer: { id: b.customerId, name: b.customerName, phone: b.phone },
    address: b.address,
    notes: b.notes,
    createdBy: { label: 'Admin (phone order)', userId: req.user._id },
    enforceStoreRules: false,
  });
  res.status(201).json(order);
});

// POST /api/admin/orders/:id/cancel-request  { approve: true } or { approve: false, note: "Already packed" }
router.post(
  '/:id/cancel-request',
  validate({ params: idParam, body: z.object({ approve: z.boolean(), note: z.string().trim().max(300).default('') }) }),
  async (req, res) => {
    const { approve, note } = req.body;
    if (!approve) return res.json(await declineCancel(req.params.id, note || 'The order is already being prepared.'));
    const order = await Order.findById(req.params.id);
    if (!order) throw notFound('Order');
    if (order.cancelRequest?.status !== 'pending') throw conflict('There is no open cancel request for this order');
    return res.json(await changeStatus(order._id, 'Cancelled', req.user, order.cancelRequest.reason || 'Cancelled on request'));
  },
);

// POST /api/admin/orders/:id/refunded: the money was sent back in the Razorpay dashboard
router.post('/:id/refunded', validate({ params: idParam }), async (req, res) => res.json(await markRefunded(req.params.id)));

const noteBody = z.object({ note: z.string().trim().max(300).optional() });

// POST /api/admin/orders/:id/accept
router.post('/:id/accept', validate({ params: idParam, body: noteBody }), async (req, res) => {
  res.json(await changeStatus(req.params.id, 'Accepted', req.user, req.body.note));
});

// POST /api/admin/orders/:id/reject  { note: "Outside delivery area" }
router.post('/:id/reject', validate({ params: idParam, body: noteBody }), async (req, res) => {
  res.json(await changeStatus(req.params.id, 'Rejected', req.user, req.body.note));
});

// PATCH /api/admin/orders/:id/status  { status, note? }
router.patch(
  '/:id/status',
  validate({ params: idParam, body: z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(300).optional() }) }),
  async (req, res) => {
    res.json(await changeStatus(req.params.id, req.body.status, req.user, req.body.note));
  },
);

// PATCH /api/admin/orders/:id/assign  { deliveryPersonId: "d-1" | null }
router.patch(
  '/:id/assign',
  validate({ params: idParam, body: z.object({ deliveryPersonId: z.string().min(1).nullable() }) }),
  async (req, res) => {
    res.json(await assignDelivery(req.params.id, req.body.deliveryPersonId));
  },
);

// DELETE /api/admin/orders  { ids: ["CM24001", ...] } — bulk delete (Orders list checkboxes)
router.delete('/', validate({ body: z.object({ ids: z.array(z.string()).min(1).max(500) }) }), async (req, res) => {
  const r = await Order.deleteMany({ _id: { $in: req.body.ids } });
  res.json({ deleted: r.deletedCount });
});

// DELETE /api/admin/orders/:id
router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Order.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Order');
  res.status(204).end();
});

export default router;
