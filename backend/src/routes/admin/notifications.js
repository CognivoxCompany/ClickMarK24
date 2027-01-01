import { Router } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../../lib/errors.js';
import { pushToRoles } from '../../lib/push.js';
import { idParam, validate } from '../../middleware/validate.js';
import { AUDIENCES, NOTIFICATION_TYPES, Notification, ROLE_OF_AUDIENCE } from '../../models/Notification.js';

const router = Router();

const fields = {
  title: z.string().trim().min(2, 'Enter a title').max(80),
  message: z.string().trim().min(2, 'Enter a message').max(500),
  type: z.enum(NOTIFICATION_TYPES),
  audience: z.enum(AUDIENCES),
  expiresAt: z.coerce.date().nullable(),
};
const inFuture = (d) => {
  if (d && d <= new Date()) throw badRequest('The end time is in the past');
};

// GET /api/admin/notifications: the last 200, newest first, expired ones too (not the automatic notices of riders and vendors)
router.get('/', async (_req, res) => res.json(await Notification.find({ userId: null }).sort({ createdAt: -1 }).limit(200)));

// POST: saves it and sends a push to everyone in the audience who has an app (delivery staff use the website: they see it there)
router.post('/', validate({ body: z.object({ ...fields, type: fields.type.default('info'), audience: fields.audience.default('customers'), expiresAt: fields.expiresAt.default(null) }) }), async (req, res) => {
  inFuture(req.body.expiresAt);
  const n = await Notification.create(req.body);
  // In the background: the response doesn't wait for Firebase.
  pushToRoles(ROLE_OF_AUDIENCE[n.audience], { title: n.title, body: n.message, data: { type: 'notification', notificationId: n._id } });
  res.status(201).json(n);
});

// PUT /:id: changes what the app lists; no second push
router.put('/:id', validate({ params: idParam, body: z.object(fields).partial() }), async (req, res) => {
  inFuture(req.body.expiresAt);
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, userId: null }, { $set: req.body }, { returnDocument: 'after' });
  if (!n) throw notFound('Notification');
  res.json(n);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Notification.deleteOne({ _id: req.params.id, userId: null });
  if (!r.deletedCount) throw notFound('Notification');
  res.status(204).end();
});

export default router;
