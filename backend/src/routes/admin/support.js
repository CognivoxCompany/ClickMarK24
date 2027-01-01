import { Router } from 'express';
import { idParam, validate } from '../../middleware/validate.js';
import { notFound } from '../../lib/errors.js';
import { pushToUser } from '../../lib/push.js';
import { imageUpload } from '../../lib/upload.js';
import { SupportMessage } from '../../models/SupportMessage.js';
import { User } from '../../models/User.js';
import { conversation, markRead, sendMessage } from '../../services/support.js';

// Support chat with customers, delivery staff and vendors. The pages ask for news every few seconds.
// :id is the person's user id; `customer` in the answers is that person, with their role.
const router = Router();

// GET /api/admin/support: conversations, newest message first → [{ customer, last, unread }]
router.get('/', async (_req, res) => {
  const rows = await SupportMessage.aggregate([
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $group: {
        _id: '$customerId',
        last: { $first: '$$ROOT' },
        unread: { $sum: { $cond: [{ $and: [{ $eq: ['$from', 'customer'] }, { $eq: ['$read', false] }] }, 1, 0] } },
      },
    },
    { $sort: { 'last.createdAt': -1 } },
    { $limit: 500 },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }, { name: 1, phone: 1, email: 1, role: 1, shopName: 1 });
  const byId = new Map(users.map((u) => [u._id, u]));
  res.json(
    rows.map(({ _id, last, unread }) => {
      const u = byId.get(_id);
      return {
        customer: { id: _id, role: u?.role || 'customer', shopName: u?.shopName || '', name: u?.name || '', phone: u?.phone || '', email: u?.email || '' },
        last: { from: last.from, text: last.text, image: last.image, read: last.read, createdAt: last.createdAt },
        unread,
      };
    }),
  );
});

// GET /api/admin/support/unread → { chats }: conversations waiting for an answer (sidebar badge)
router.get('/unread', async (_req, res) => {
  res.json({ chats: (await SupportMessage.distinct('customerId', { from: 'customer', read: false })).length });
});

const person = async (id) => {
  const u = await User.findOne({ _id: id, role: { $in: ['customer', 'delivery', 'vendor'] } }, { name: 1 });
  if (!u) throw notFound('Person');
  return u;
};

// GET /api/admin/support/:id: the conversation, oldest first
router.get('/:id', validate({ params: idParam }), async (req, res) => res.json(await conversation(req.params.id)));

// POST /api/admin/support/:id/read: the admin has seen the customer's messages
router.post('/:id/read', validate({ params: idParam }), async (req, res) => {
  await markRead(req.params.id, 'admin');
  res.status(204).end();
});

// POST /api/admin/support/:id  { text } or multipart text + image. Also starts a new conversation.
router.post('/:id', validate({ params: idParam }), imageUpload, async (req, res) => {
  const u = await person(req.params.id);
  const m = await sendMessage(req, u._id, 'admin');
  await markRead(u._id, 'admin');
  pushToUser(u._id, { title: 'Click Mart 24 Support', body: m.text.slice(0, 150) || '📷 Photo', data: { type: 'support' } });
  res.status(201).json(m);
});

export default router;
