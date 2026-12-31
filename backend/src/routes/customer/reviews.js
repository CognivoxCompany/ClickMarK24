import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { Review } from '../../models/Review.js';
import { saveReview } from '../../services/reviews.js';

// Reviews written by the signed-in customer.
const router = Router();
const mine = ({ _id, orderId, productId, rating, text, createdAt }) => ({ id: _id, orderId, productId, rating, text, createdAt });

// GET /api/customer/reviews?orderId=
router.get('/', validate({ query: z.object({ orderId: z.string().max(64).optional() }) }), async (req, res) => {
  const { orderId } = req.valid.query;
  const list = await Review.find({ customerId: req.user._id, ...(orderId ? { orderId } : {}) }).sort({ createdAt: -1 }).limit(200);
  res.json(list.map(mine));
});

// POST /api/customer/reviews  { orderId, productId, rating: 1..5, text? }: sending it again changes the review
const body = z.object({
  orderId: z.string().min(1).max(64),
  productId: z.string().min(1).max(64),
  rating: z.number().int().min(1, 'Choose 1 to 5 stars').max(5),
  text: z.string().trim().max(500).default(''),
});
router.post('/', validate({ body }), async (req, res) => res.status(201).json(mine(await saveReview(req.user, req.body))));

export default router;
