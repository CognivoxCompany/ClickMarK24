import { Router } from 'express';
import { z } from 'zod';
import { conflict, notFound } from '../../lib/errors.js';
import { firebaseAdminAuth, hasServiceAccount } from '../../lib/firebase.js';
import { ACTIVE_STATUSES } from '../../lib/orderFlow.js';
import { Order } from '../../models/Order.js';
import { addressInput, normaliseAddresses, optionalEmail, validate } from '../../middleware/validate.js';
import { newId } from '../../models/plugins.js';
import { Coupon } from '../../models/Coupon.js';
import { Review } from '../../models/Review.js';
import { SupportMessage } from '../../models/SupportMessage.js';
import { storeDayKey } from '../../lib/time.js';
import { User } from '../../models/User.js';
import { MAX_TOKENS_PER_USER } from '../../lib/push.js';

// The signed-in customer's own profile and saved addresses (req.user is their User document).
const router = Router();

const profileJson = (u) => {
  const j = u.toJSON();
  return { id: j.id, name: j.name, phone: j.phone, email: j.email, birthDate: j.birthDate || null, joinedAt: j.joinedAt, profileComplete: Boolean(j.name), addresses: j.addresses };
};

const addrParam = z.object({ addressId: z.string().min(1).max(64) });

// Saves a new address list with exactly one default, and returns the list.
const saveAddresses = async (user, list) => {
  user.addresses = normaliseAddresses(list, newId);
  await user.save();
  return user.toJSON().addresses;
};

const plain = (user) => user.toJSON().addresses; // [{ id, ... }]

const birthDateInput = z.iso.date('Enter a valid birth date').refine((d) => d >= '1900-01-01' && d < storeDayKey(new Date()), 'Enter a valid birth date');

// GET /api/customer/me
router.get('/me', (req, res) => res.json(profileJson(req.user)));

// PUT /api/customer/me: name, email and birth date (the phone comes from the OTP login and can't be changed here).
// The birth date can be set once, because the birthday coupon depends on it.
router.put(
  '/me',
  validate({ body: z.object({ name: z.string().trim().min(2, 'Enter your name').max(80), email: optionalEmail, birthDate: birthDateInput.optional() }) }),
  async (req, res) => {
    const { birthDate } = req.body;
    if (birthDate && req.user.birthDate && birthDate !== req.user.birthDate) throw conflict("Your birth date is already saved and can't be changed. Please contact support.");
    if (birthDate) req.user.birthDate = birthDate;
    req.user.name = req.body.name;
    if (req.body.email !== undefined) req.user.email = req.body.email;
    await req.user.save();
    res.json(profileJson(req.user));
  },
);

// DELETE /api/customer/me: deletes the customer's account (Play Store account-deletion requirement).
// Their name, phone, email, birth date, saved addresses and support chat are erased and their Firebase login is removed.
// Their reviews stay without their name. Past orders stay for the store's accounts, no longer linked to a person. Signing in again
// with the same number starts a brand-new account.
router.delete('/me', async (req, res) => {
  const u = req.user;
  if (await Order.exists({ customerId: u._id, status: { $in: ACTIVE_STATUSES } })) {
    throw conflict('You have an order in progress. You can delete your account once it is delivered or cancelled.');
  }
  const uids = [...new Set([u.firebaseUid, ...(u.firebaseUids || [])].filter(Boolean))];
  if (hasServiceAccount()) await Promise.all(uids.map((uid) => firebaseAdminAuth().deleteUser(uid).catch(() => {})));
  u.name = 'Deleted account';
  u.phone = '';
  u.email = '';
  u.addresses = [];
  u.active = false;
  u.firebaseUid = undefined;
  u.firebaseUids = undefined;
  u.fcmTokens = undefined;
  u.birthDate = undefined;
  u.notificationsReadAt = undefined;
  u.referralCode = undefined;
  await u.save();
  await Promise.all([SupportMessage.deleteMany({ customerId: u._id }), Coupon.deleteMany({ userId: u._id }), Review.updateMany({ customerId: u._id }, { $set: { customerId: null, customerName: 'Customer' } })]);
  res.status(204).end();
});

// PUT /api/customer/push-token { token }: this phone's Firebase Cloud Messaging token, for order notifications.
// A phone belongs to one account at a time, so the token is removed from anyone else first.
const tokenBody = z.object({ token: z.string().trim().min(20).max(4096) });
router.put('/push-token', validate({ body: tokenBody }), async (req, res) => {
  const { token } = req.body;
  await User.updateMany({ _id: { $ne: req.user._id }, fcmTokens: token }, { $pull: { fcmTokens: token } });
  // Newest last; keep the last MAX_TOKENS_PER_USER phones.
  await User.updateOne({ _id: req.user._id }, { $pull: { fcmTokens: token } });
  await User.updateOne({ _id: req.user._id }, { $push: { fcmTokens: { $each: [token], $slice: -MAX_TOKENS_PER_USER } } });
  res.status(204).end();
});

// DELETE /api/customer/push-token { token }: sign-out on this phone (no more notifications here).
router.delete('/push-token', validate({ body: tokenBody }), async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { fcmTokens: req.body.token } });
  res.status(204).end();
});

// GET /api/customer/addresses
router.get('/addresses', (req, res) => res.json(plain(req.user)));

// POST /api/customer/addresses: the first address, or one sent with isDefault: true, becomes the default.
router.post('/addresses', validate({ body: addressInput }), async (req, res) => {
  const list = plain(req.user).map((a) => ({ ...a, isDefault: req.body.isDefault ? false : a.isDefault }));
  const { id: _ignored, ...input } = req.body;
  const created = { ...input, id: newId('a') };
  const saved = await saveAddresses(req.user, [...list, created]);
  res.status(201).json(saved.find((a) => a.id === created.id));
});

// PUT /api/customer/addresses/:addressId
router.put('/addresses/:addressId', validate({ params: addrParam, body: addressInput }), async (req, res) => {
  const { addressId } = req.valid.params;
  const list = plain(req.user);
  const i = list.findIndex((a) => a.id === addressId);
  if (i < 0) throw notFound('Address');
  const keepDefault = list[i].isDefault; // editing can make an address default, never quietly un-default it
  const isDefault = req.body.isDefault || keepDefault;
  const next = list.map((a, j) => (j === i ? { ...req.body, id: addressId, isDefault } : { ...a, isDefault: isDefault ? false : a.isDefault }));
  const saved = await saveAddresses(req.user, next);
  res.json(saved.find((a) => a.id === addressId));
});

// PATCH /api/customer/addresses/:addressId/default
router.patch('/addresses/:addressId/default', validate({ params: addrParam }), async (req, res) => {
  const { addressId } = req.valid.params;
  const list = plain(req.user);
  if (!list.some((a) => a.id === addressId)) throw notFound('Address');
  res.json(await saveAddresses(req.user, list.map((a) => ({ ...a, isDefault: a.id === addressId }))));
});

// DELETE /api/customer/addresses/:addressId: if it was the default, the first remaining one takes over.
router.delete('/addresses/:addressId', validate({ params: addrParam }), async (req, res) => {
  const { addressId } = req.valid.params;
  const list = plain(req.user);
  if (!list.some((a) => a.id === addressId)) throw notFound('Address');
  res.json(await saveAddresses(req.user, list.filter((a) => a.id !== addressId)));
});

export default router;
