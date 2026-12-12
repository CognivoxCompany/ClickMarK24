import { Router } from 'express';
import { z } from 'zod';
import { optionalEmail, phone10, validate } from '../../middleware/validate.js';
import { Enquiry } from '../../models/Enquiry.js';

// Franchise enquiry from the app's "Become a Franchise Partner" form.
const router = Router();

// The Enquiry model has name, phone, city, state and message. The app's extra fields (email, address,
// investment) are added to the message so the admin sees them.
router.post(
  '/',
  validate({
    body: z.object({
      name: z.string().trim().min(2, 'Enter your name').max(80),
      phone: phone10,
      email: optionalEmail,
      city: z.string().trim().min(2, 'Enter your city').max(80),
      state: z.string().trim().max(80).default(''),
      address: z.string().trim().max(300).default(''),
      investment: z.string().trim().max(60).default(''),
      message: z.string().trim().max(1000).default(''),
    }),
  }),
  async (req, res) => {
    const { name, phone, email, city, state, address, investment, message } = req.body;
    const extra = [
      email && `Email: ${email}`,
      address && `Address: ${address}`,
      investment && `Investment: ${investment}`,
    ].filter(Boolean);
    const e = await Enquiry.create({
      name,
      phone,
      city,
      state,
      message: [message, ...extra].filter(Boolean).join('\n'),
      customerId: req.user._id,
    });
    res.status(201).json({ id: e._id, referenceId: e._id.toUpperCase(), status: e.status, createdAt: e.createdAt });
  },
);

// GET /api/customer/enquiries: the customer's own enquiries and their status.
router.get('/', async (req, res) => {
  const list = await Enquiry.find({ customerId: req.user._id }).sort({ createdAt: -1 });
  res.json(list.map((e) => ({ id: e._id, referenceId: e._id.toUpperCase(), name: e.name, city: e.city, status: e.status, createdAt: e.createdAt })));
});

export default router;
