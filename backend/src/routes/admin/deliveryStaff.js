import { Router } from 'express';
import { z } from 'zod';
import { boolish, escapeRegex, idParam, phone10, validate, patchOf } from '../../middleware/validate.js';
import { conflict, notFound } from '../../lib/errors.js';
import { ACTIVE_STATUSES } from '../../lib/orderFlow.js';
import { firebaseAdminAuth, hasServiceAccount } from '../../lib/firebase.js';
import { User } from '../../models/User.js';
import { Order } from '../../models/Order.js';
import { Notification } from '../../models/Notification.js';
import { SupportMessage } from '../../models/SupportMessage.js';
import { newId } from '../../models/plugins.js';

const router = Router();

const staffBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phone10,
  email: z.email().transform((e) => e.toLowerCase()),
  area: z.string().trim().max(80).default(''),
  active: z.boolean().default(true),
});

const withCounts = async (staff) => {
  const rows = await Order.aggregate([
    { $match: { deliveryPersonId: { $in: staff.map((s) => s._id) } } },
    {
      $group: {
        _id: '$deliveryPersonId',
        assigned: { $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, 1, 0] } },
        earnings: { $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, { $ifNull: ['$riderPayout', 0] }, 0] } },
      },
    },
  ]);
  const c = Object.fromEntries(rows.map((r) => [r._id, r]));
  return staff.map((s) => ({ ...s.toJSON(), assignedOrders: c[s._id]?.assigned || 0, completedDeliveries: c[s._id]?.completed || 0, earnings: c[s._id]?.earnings || 0 }));
};

const emailTaken = (email, exceptId) => User.exists({ email, role: { $in: ['admin', 'delivery', 'vendor'] }, _id: { $ne: exceptId } });

// GET /api/admin/delivery-staff?q=&active=&area=
router.get(
  '/',
  validate({ query: z.object({ q: z.string().trim().max(80).optional(), active: boolish.optional(), area: z.string().trim().max(80).optional() }) }),
  async (req, res) => {
    const { q, active, area } = req.valid.query;
    const filter = { role: 'delivery' };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    if (active !== undefined) filter.active = active;
    if (area) filter.area = area;
    const staff = await User.find(filter).sort({ name: 1 });
    res.json(await withCounts(staff));
  },
);

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const s = await User.findOne({ _id: req.params.id, role: 'delivery' });
  if (!s) throw notFound('Delivery person');
  const recentOrders = await Order.find({ deliveryPersonId: s._id }).sort({ createdAt: -1 }).limit(20);
  res.json({ ...(await withCounts([s]))[0], recentOrders });
});

router.post('/', validate({ body: staffBody }), async (req, res) => {
  if (await emailTaken(req.body.email)) throw conflict('This email is already used by another staff account');
  const s = await User.create({ _id: newId('d'), role: 'delivery', loginCreated: false, ...req.body });
  res.status(201).json((await withCounts([s]))[0]);
});

router.put('/:id', validate({ params: idParam, body: patchOf(staffBody) }), async (req, res) => {
  const s = await User.findOne({ _id: req.params.id, role: 'delivery' });
  if (!s) throw notFound('Delivery person');
  if (req.body.email && req.body.email !== s.email) {
    if (await emailTaken(req.body.email, s._id)) throw conflict('This email is already used by another staff account');
    if (s.firebaseUid) throw conflict('This person already has a login; change the email in Firebase first');
  }
  Object.assign(s, req.body);
  await s.save();
  // Deactivating also blocks their Firebase sign-in, if they have one.
  if (req.body.active !== undefined && s.firebaseUid && hasServiceAccount()) await firebaseAdminAuth().updateUser(s.firebaseUid, { disabled: !s.active });
  res.json((await withCounts([s]))[0]);
});

// POST /api/admin/delivery-staff/:id/create-login
// Creates the Firebase email login and returns a password-setup link to send to the person.
router.post('/:id/create-login', validate({ params: idParam }), async (req, res) => {
  const s = await User.findOne({ _id: req.params.id, role: 'delivery' });
  if (!s) throw notFound('Delivery person');
  const auth = firebaseAdminAuth();

  let fbUser;
  try {
    fbUser = await auth.getUserByEmail(s.email);
  } catch {
    fbUser = await auth.createUser({ email: s.email, displayName: s.name, disabled: !s.active });
  }
  await auth.setCustomUserClaims(fbUser.uid, { role: 'delivery' });
  s.firebaseUid = fbUser.uid;
  s.loginCreated = true;
  await s.save();
  const passwordSetupLink = await auth.generatePasswordResetLink(s.email);
  res.json({ staff: s, passwordSetupLink });
});

// DELETE /api/admin/delivery-staff/:id — not while they have open orders
router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const s = await User.findOne({ _id: req.params.id, role: 'delivery' });
  if (!s) throw notFound('Delivery person');
  const open = await Order.countDocuments({ deliveryPersonId: s._id, status: { $in: ACTIVE_STATUSES } });
  if (open) throw conflict(`${s.name} has ${open} open order(s). Reassign them first.`, { openOrders: open });
  if (s.firebaseUid && hasServiceAccount()) await firebaseAdminAuth().deleteUser(s.firebaseUid).catch(() => {});
  await Promise.all([SupportMessage.deleteMany({ customerId: s._id }), Notification.deleteMany({ userId: s._id })]);
  await s.deleteOne();
  res.status(204).end();
});

export default router;
