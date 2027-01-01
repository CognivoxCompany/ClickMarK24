import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import catalog from './customer/catalog.js';
import profile from './customer/profile.js';
import orders from './customer/orders.js';
import coupons from './customer/coupons.js';
import support from './shared/support.js';
import reviews from './customer/reviews.js';
import notifications from './shared/notifications.js';
import pushToken from './shared/pushToken.js';
import enquiries from './customer/enquiries.js';

// Customer app API (/api/customer).
// Public:  store settings, categories, products, banners, combo offers, product reviews (no sign-in needed to browse).
// Signed in as a customer: profile, addresses, orders, coupons, support chat, reviews, announcements, franchise enquiry.
const router = Router();

router.use(catalog);

router.use(requireAuth, requireRole('customer'));
router.use(profile);
router.use('/orders', orders);
router.use('/enquiries', enquiries);
router.use('/coupons', coupons);
router.use('/support', support);
router.use('/reviews', reviews);
router.use('/notifications', notifications);
router.use('/push-token', pushToken);

export default router;
