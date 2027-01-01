import { Router } from 'express';
import { z } from 'zod';
import { boolish, escapeRegex, idParam, phone10, validate, patchOf } from '../../middleware/validate.js';
import { conflict, notFound } from '../../lib/errors.js';
import { ACTIVE_STATUSES } from '../../lib/orderFlow.js';
import { firebaseAdminAuth, hasServiceAccount } from '../../lib/firebase.js';
import { User, VENDOR_APPROVAL } from '../../models/User.js';
import { Order } from '../../models/Order.js';
import { Notification } from '../../models/Notification.js';
import { SupportMessage } from '../../models/SupportMessage.js';
import { noticeTo } from '../../services/notices.js';
import { Product } from '../../models/Product.js';
import { getSettings } from '../../models/Settings.js';
import { NO_EARNINGS, rateFor, vendorEarnings } from '../../lib/commission.js';
import { newId } from '../../models/plugins.js';

// Admin → Vendors: shops / partners that sell through Click Mart 24 with their own products.
// A vendor added here is approved straight away; vendors who applied themselves come in as "pending".
// Switching a vendor off (active: false) or leaving it unapproved hides all its products from customers.
const router = Router();

const vendorBody = z.object({
  name: z.string().trim().min(2).max(80),
  shopName: z.string().trim().min(2).max(80),
  phone: phone10,
  email: z.email().transform((e) => e.toLowerCase()),
  area: z.string().trim().max(80).default(''),
  active: z.boolean().default(true),
  commissionPercent: z.number().min(0).max(100).nullable().default(null), // null = the store's default rate
});

const withCounts = async (vendors) => {
  const ids = vendors.map((v) => v._id);
  const [settings, earnings, products, orders] = await Promise.all([
    getSettings(),
    vendorEarnings(Order, ids),
    Product.aggregate([
      { $match: { vendorId: { $in: ids } } },
      { $group: { _id: '$vendorId', total: { $sum: 1 }, active: { $sum: { $cond: ['$active', 1, 0] } } } },
    ]),
    Order.aggregate([
      { $match: { vendorIds: { $in: ids } } },
      { $unwind: '$vendorIds' },
      { $match: { vendorIds: { $in: ids } } },
      {
        $group: {
          _id: '$vendorIds',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const p = Object.fromEntries(products.map((r) => [r._id, r]));
  const o = Object.fromEntries(orders.map((r) => [r._id, r]));
  return vendors.map((v) => ({
    ...v.toJSON(),
    productCount: p[v._id]?.total || 0,
    activeProductCount: p[v._id]?.active || 0,
    orderCount: o[v._id]?.total || 0,
    openOrderCount: o[v._id]?.open || 0,
    commissionPercent: v.commissionPercent ?? null,
    commissionRate: rateFor(v, settings), // the rate in use (own or store default)
    earnings: earnings[v._id] || NO_EARNINGS, // delivered orders: { sales, commission, payable }
  }));
};

const emailTaken = (email, exceptId) => User.exists({ email, role: { $in: ['admin', 'delivery', 'vendor'] }, _id: { $ne: exceptId } });

const findVendor = async (id) => {
  const v = await User.findOne({ _id: id, role: 'vendor' });
  if (!v) throw notFound('Vendor');
  return v;
};

// Keeps the vendor's Firebase sign-in in step with active (only when the service account can do it).
const syncFirebaseDisabled = async (v) => {
  if (v.firebaseUid && hasServiceAccount()) await firebaseAdminAuth().updateUser(v.firebaseUid, { disabled: !v.active });
};

// GET /api/admin/vendors?q=&active=&approval=
router.get(
  '/',
  validate({
    query: z.object({ q: z.string().trim().max(80).optional(), active: boolish.optional(), approval: z.enum(VENDOR_APPROVAL).optional() }),
  }),
  async (req, res) => {
    const { q, active, approval } = req.valid.query;
    const filter = { role: 'vendor' };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { shopName: rx }, { email: rx }, { phone: rx }];
    }
    if (active !== undefined) filter.active = active;
    if (approval) filter.approval = approval;
    const vendors = await User.find(filter).sort({ createdAt: -1 });
    const all = await User.aggregate([{ $match: { role: 'vendor' } }, { $group: { _id: '$approval', n: { $sum: 1 } } }]);
    const stats = Object.fromEntries(VENDOR_APPROVAL.map((a) => [a, all.find((r) => r._id === a)?.n || 0]));
    res.json({ items: await withCounts(vendors), stats });
  },
);

// GET /api/admin/vendors/:id: the vendor, its products and recent orders
router.get('/:id', validate({ params: idParam }), async (req, res) => {
  const v = await findVendor(req.params.id);
  const [products, recentOrders] = await Promise.all([
    Product.find({ vendorId: v._id }).sort({ createdAt: -1 }),
    Order.find({ vendorIds: v._id }).sort({ createdAt: -1 }).limit(20),
  ]);
  res.json({ ...(await withCounts([v]))[0], products, recentOrders });
});

router.post('/', validate({ body: vendorBody }), async (req, res) => {
  if (await emailTaken(req.body.email)) throw conflict('This email is already used by another account');
  const v = await User.create({ _id: newId('v'), role: 'vendor', approval: 'approved', loginCreated: false, ...req.body });
  res.status(201).json((await withCounts([v]))[0]);
});

router.put('/:id', validate({ params: idParam, body: patchOf(vendorBody) }), async (req, res) => {
  const v = await findVendor(req.params.id);
  if (req.body.email && req.body.email !== v.email) {
    if (await emailTaken(req.body.email, v._id)) throw conflict('This email is already used by another account');
    if (v.firebaseUid) throw conflict('This vendor already has a login; change the email in Firebase first');
  }
  Object.assign(v, req.body);
  await v.save();
  if (req.body.active !== undefined) await syncFirebaseDisabled(v);
  res.json((await withCounts([v]))[0]);
});

// PATCH /api/admin/vendors/:id/status  { active }   switch the vendor (and so all its products) on / off
router.patch('/:id/status', validate({ params: idParam, body: z.object({ active: z.boolean() }) }), async (req, res) => {
  const v = await findVendor(req.params.id);
  v.active = req.body.active;
  await v.save();
  await syncFirebaseDisabled(v);
  res.json((await withCounts([v]))[0]);
});

// PATCH /api/admin/vendors/:id/approval  { approval: "approved" | "rejected" | "pending" }
router.patch('/:id/approval', validate({ params: idParam, body: z.object({ approval: z.enum(VENDOR_APPROVAL) }) }), async (req, res) => {
  const v = await findVendor(req.params.id);
  const before = v.approval;
  v.approval = req.body.approval;
  await v.save();
  if (before !== 'approved' && v.approval === 'approved') await noticeTo(v._id, { type: 'account', title: 'Your shop is approved', message: 'Add your products: customers can order them now.' });
  res.json((await withCounts([v]))[0]);
});

// POST /api/admin/vendors/:id/create-login
// { password? }: with a password the vendor can sign in with it straight away; without one, the vendor opens
// the returned password-setup link. Calling it again (no password) gives a new link.
router.post('/:id/create-login', validate({ params: idParam, body: z.object({ password: z.string().min(8, 'Use at least 8 characters').max(100).optional() }) }), async (req, res) => {
  const { password } = req.body;
  const v = await findVendor(req.params.id);
  if (v.approval !== 'approved') throw conflict('Approve the vendor before creating a login');
  const auth = firebaseAdminAuth();
  let created = false;
  let fbUser;
  try {
    fbUser = await auth.getUserByEmail(v.email);
  } catch {
    fbUser = await auth.createUser({ email: v.email, displayName: v.name, disabled: !v.active, ...(password ? { password } : {}) });
    created = true;
  }
  if (password && !created) {
    // Never change the password of a login that isn't this vendor's own.
    if (fbUser.uid !== v.firebaseUid) throw conflict('This email already has a login. Create the login without a password and send the vendor the link.');
    await auth.updateUser(fbUser.uid, { password });
  }
  await auth.setCustomUserClaims(fbUser.uid, { role: 'vendor' });
  v.firebaseUid = fbUser.uid;
  v.loginCreated = true;
  await v.save();
  const passwordSetupLink = password ? null : await auth.generatePasswordResetLink(v.email);
  res.json({ vendor: v, passwordSetupLink });
});

// DELETE /api/admin/vendors/:id: only a vendor with no products and no orders (switch it off instead)
router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const v = await findVendor(req.params.id);
  const [products, orders] = await Promise.all([Product.countDocuments({ vendorId: v._id }), Order.countDocuments({ vendorIds: v._id })]);
  if (products || orders) {
    throw conflict(`${v.shopName || v.name} has ${products} product(s) and ${orders} order(s). Switch the vendor off instead.`, { products, orders });
  }
  if (v.firebaseUid && hasServiceAccount()) await firebaseAdminAuth().deleteUser(v.firebaseUid).catch(() => {});
  await Promise.all([SupportMessage.deleteMany({ customerId: v._id }), Notification.deleteMany({ userId: v._id })]);
  await v.deleteOne();
  res.status(204).end();
});

export default router;
