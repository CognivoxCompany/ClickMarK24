import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import { addressInput, normaliseAddresses, optionalEmail, validate } from '../../middleware/validate.js';
import { newId } from '../../models/plugins.js';

// The signed-in customer's own profile and saved addresses (req.user is their User document).
const router = Router();

const profileJson = (u) => {
  const j = u.toJSON();
  return { id: j.id, name: j.name, phone: j.phone, email: j.email, joinedAt: j.joinedAt, profileComplete: Boolean(j.name), addresses: j.addresses };
};

const addrParam = z.object({ addressId: z.string().min(1).max(64) });

// Saves a new address list with exactly one default, and returns the list.
const saveAddresses = async (user, list) => {
  user.addresses = normaliseAddresses(list, newId);
  await user.save();
  return user.toJSON().addresses;
};

const plain = (user) => user.toJSON().addresses; // [{ id, ... }]

// GET /api/customer/me
router.get('/me', (req, res) => res.json(profileJson(req.user)));

// PUT /api/customer/me: name and email (the phone comes from the OTP login and can't be changed here).
router.put(
  '/me',
  validate({ body: z.object({ name: z.string().trim().min(2, 'Enter your name').max(80), email: optionalEmail }) }),
  async (req, res) => {
    req.user.name = req.body.name;
    if (req.body.email !== undefined) req.user.email = req.body.email;
    await req.user.save();
    res.json(profileJson(req.user));
  },
);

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
