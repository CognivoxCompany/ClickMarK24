import { Router } from 'express';
import { addDays } from '../../lib/time.js';
import { Notification, notExpired } from '../../models/Notification.js';
import { User } from '../../models/User.js';

// Announcements for the signed-in customer: the last 60 days, not expired.
const router = Router();
const visible = () => ({ createdAt: { $gte: addDays(new Date(), -60) }, ...notExpired() });
// Until the list is opened for the first time, only what was sent after joining is new.
const seenUntil = (user) => user.notificationsReadAt || user.joinedAt || new Date(0);

// GET /api/customer/notifications → [{ id, title, message, type, expiresAt, createdAt, read }]
router.get('/', async (req, res) => {
  const list = await Notification.find(visible()).sort({ createdAt: -1 }).limit(100);
  res.json(list.map((n) => ({ ...n.toJSON(), read: n.createdAt <= seenUntil(req.user) })));
});

// GET /api/customer/notifications/unread → { unread }
router.get('/unread', async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ $and: [visible(), { createdAt: { $gt: seenUntil(req.user) } }] }) });
});

// POST /api/customer/notifications/read: everything up to now is seen
router.post('/read', async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $set: { notificationsReadAt: new Date() } });
  res.status(204).end();
});

export default router;
