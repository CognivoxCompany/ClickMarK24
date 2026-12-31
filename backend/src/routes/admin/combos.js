import { Router } from 'express';
import { z } from 'zod';
import { idParam, patchOf, validate } from '../../middleware/validate.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { ComboOffer } from '../../models/ComboOffer.js';
import { Product } from '../../models/Product.js';

// Combo offers: "pick any N of these products for one price".
const router = Router();

const comboBody = z.object({
  title: z.string().trim().min(2, 'Enter a title').max(80),
  price: z.number().int('Use whole rupees').min(1, 'Enter the combo price').max(100000),
  pickCount: z.number().int().min(1).max(20).default(3),
  productIds: z.array(z.string().min(1).max(64)).min(1, 'Choose the products').max(500).transform((ids) => [...new Set(ids)]),
  startDate: z.iso.date('Choose the start date'),
  endDate: z.iso.date('Choose the end date'),
  active: z.boolean().default(true),
  image: z.string().max(500).default(''),
});

const check = async (o, idsChanged) => {
  if (o.endDate < o.startDate) throw badRequest('The end date is before the start date');
  if (o.productIds.length < o.pickCount) throw badRequest(`Choose at least ${o.pickCount} products, or lower the number to pick`);
  if (idsChanged && (await Product.countDocuments({ _id: { $in: o.productIds } })) !== o.productIds.length) throw badRequest('Some of the chosen products no longer exist');
};

router.get('/', async (_req, res) => res.json(await ComboOffer.find().sort({ createdAt: -1 })));

router.post('/', validate({ body: comboBody }), async (req, res) => {
  await check(req.body, true);
  res.status(201).json(await ComboOffer.create(req.body));
});

// PUT /api/admin/combos/:id — partial update allowed
router.put('/:id', validate({ params: idParam, body: patchOf(comboBody) }), async (req, res) => {
  const o = await ComboOffer.findById(req.params.id);
  if (!o) throw notFound('Combo offer');
  o.set(req.body);
  await check(o, req.body.productIds !== undefined);
  res.json(await o.save());
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await ComboOffer.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Combo offer');
  res.status(204).end();
});

export default router;
