import { Router } from 'express';
import { z } from 'zod';
import { idParam, patchOf, validate } from '../../middleware/validate.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { Banner } from '../../models/Banner.js';
import { Category } from '../../models/Category.js';

// Home-screen banners of the customer app. Upload the picture first: POST /api/admin/uploads?folder=banners
const router = Router();

const bannerBody = z.object({
  image: z.string().min(1, 'Add a banner image').max(500),
  displayOrder: z.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
  categoryId: z.string().min(1).nullable().default(null),
});

const checkCategory = async (id) => {
  if (id && !(await Category.exists({ _id: id }))) throw badRequest('Category does not exist');
};

// GET /api/admin/banners: in the order customers see them
router.get('/', async (_req, res) => res.json(await Banner.find().sort({ displayOrder: 1, createdAt: -1 })));

router.post('/', validate({ body: bannerBody }), async (req, res) => {
  await checkCategory(req.body.categoryId);
  res.status(201).json(await Banner.create(req.body));
});

// PUT /api/admin/banners/:id — partial update allowed
router.put('/:id', validate({ params: idParam, body: patchOf(bannerBody) }), async (req, res) => {
  await checkCategory(req.body.categoryId);
  const b = await Banner.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!b) throw notFound('Banner');
  res.json(b);
});

router.delete('/:id', validate({ params: idParam }), async (req, res) => {
  const r = await Banner.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw notFound('Banner');
  res.status(204).end();
});

export default router;
