import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import catalog from './customer/catalog.js';
import profile from './customer/profile.js';
import orders from './customer/orders.js';
import enquiries from './customer/enquiries.js';

// Customer app API (/api/customer).
// Public:  store settings, categories, products (no sign-in needed to browse).
// Signed in as a customer: profile, addresses, orders, franchise enquiry.
const router = Router();

router.use(catalog);

router.use(requireAuth, requireRole('customer'));
router.use(profile);
router.use('/orders', orders);
router.use('/enquiries', enquiries);

export default router;
