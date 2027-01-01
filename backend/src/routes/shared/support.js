import { Router } from 'express';
import { conflict } from '../../lib/errors.js';
import { addDays } from '../../lib/time.js';
import { imageUpload } from '../../lib/upload.js';
import { SupportMessage } from '../../models/SupportMessage.js';
import { conversation, markRead, sendMessage } from '../../services/support.js';

// The support chat of the signed-in customer, delivery person or vendor with the admin.
// Mounted as /api/{customer|delivery|vendor}/support. In a message, from: 'customer' means this person.
const router = Router();
const MAX_PER_DAY = 200;

// GET /: my conversation, oldest first
router.get('/', async (req, res) => res.json(await conversation(req.user._id)));

// GET /unread → { unread }
router.get('/unread', async (req, res) => {
  res.json({ unread: await SupportMessage.countDocuments({ customerId: req.user._id, from: 'admin', read: false }) });
});

// POST /  { text } or multipart text + image
router.post('/', imageUpload, async (req, res) => {
  const sent = await SupportMessage.countDocuments({ customerId: req.user._id, from: 'customer', createdAt: { $gte: addDays(new Date(), -1) } });
  if (sent >= MAX_PER_DAY) throw conflict('You have sent too many messages today. Please call the store.');
  res.status(201).json(await sendMessage(req, req.user._id, 'customer'));
});

// POST /read: I have seen the store's replies
router.post('/read', async (req, res) => {
  await markRead(req.user._id, 'customer');
  res.status(204).end();
});

export default router;
