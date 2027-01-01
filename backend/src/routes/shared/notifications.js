import { Router } from 'express';
import { addDays } from '../../lib/time.js';
import { Notification, forUser, notExpired } from '../../models/Notification.js';
import { User } from '../../models/User.js';

// Announcements and own notices of the signed-in person, the last 60 days, not expired.
// Mounted for customers, delivery staff and vendors: /api/{customer|delivery|vendor}/notifications.
const router = Router();
const visible = (user) => ({ $and: [{ createdAt: { $gte: addDays(new Date(), -60) } }, notExpired(), forUser(user)] });
// Until the list is opened for the first time, only what was sent after joining is new.
const seenUntil = (user) => user.notificationsReadAt || user.joinedAt || new Date(0);

// GET / → [{ id, title, message, type, orderId?, productId?, expiresAt, createdAt, read }]
router.get('/', async (req, res) => {
  const list = await Notification.find(visible(req.user)).sort({ createdAt: -1 }).limit(100);
  res.json(list.map((n) => {
    const { userId: _u, audience: _a, removeAt: _r, ...rest } = n.toJSON();
    return { ...rest, read: n.createdAt <= seenUntil(req.user) };
  }));
});

// GET /unread → { unread, latest: { id, title } | null }   (latest = the newest unread one)
router.get('/unread', async (req, res) => {
  const filter = { $and: [visible(req.user), { createdAt: { $gt: seenUntil(req.user) } }] };
  const [unread, latest] = await Promise.all([Notification.countDocuments(filter), Notification.findOne(filter).sort({ createdAt: -1 })]);
  res.json({ unread, latest: latest && { id: latest._id, title: latest.title } });
});

// POST /read: everything up to now is seen
router.post('/read', async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $set: { notificationsReadAt: new Date() } });
  res.status(204).end();
});

export default router;
