import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { MAX_TOKENS_PER_USER } from '../../lib/push.js';
import { User } from '../../models/User.js';

// Mounted for the customer and vendor apps: /api/{customer|vendor}/push-token.
const router = Router();
const body = z.object({ token: z.string().trim().min(20).max(4096) });

// PUT / { token }: this phone's Firebase Cloud Messaging token, for notifications.
// A phone belongs to one account at a time, so the token is removed from anyone else first.
router.put('/', validate({ body }), async (req, res) => {
  const { token } = req.body;
  await User.updateMany({ _id: { $ne: req.user._id }, fcmTokens: token }, { $pull: { fcmTokens: token } });
  // Newest last; keep the last MAX_TOKENS_PER_USER phones.
  await User.updateOne({ _id: req.user._id }, { $pull: { fcmTokens: token } });
  await User.updateOne({ _id: req.user._id }, { $push: { fcmTokens: { $each: [token], $slice: -MAX_TOKENS_PER_USER } } });
  res.status(204).end();
});

// DELETE / { token }: sign-out on this phone (no more notifications here).
router.delete('/', validate({ body }), async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { fcmTokens: req.body.token } });
  res.status(204).end();
});

export default router;
