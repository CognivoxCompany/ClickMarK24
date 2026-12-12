import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { ACTIVE_STATUSES, ORDER_STATUSES } from '../../lib/orderFlow.js';
import { addDays, startOfStoreDay, storeDayKey } from '../../lib/time.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { Enquiry } from '../../models/Enquiry.js';

const router = Router();

const countsByStatus = async (match = {}) => {
  const rows = await Order.aggregate([{ $match: match }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => (counts[r._id] = r.n));
  return counts;
};

// GET /api/admin/dashboard?days=7
router.get('/', validate({ query: z.object({ days: z.coerce.number().int().min(1).max(90).default(7) }) }), async (req, res) => {
  const { days } = req.valid.query;
  const today = startOfStoreDay();
  const tomorrow = addDays(today, 1);
  const salesFrom = addDays(today, -(days - 1));

  const [all, todays, totalCustomers, newCustomersToday, enquiryRows, salesRows, recent, todayRevenue] = await Promise.all([
    countsByStatus(),
    countsByStatus({ createdAt: { $gte: today, $lt: tomorrow } }),
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({ role: 'customer', joinedAt: { $gte: today } }),
    Enquiry.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.find({ status: 'Delivered', createdAt: { $gte: salesFrom, $lt: tomorrow } }, { total: 1, createdAt: 1 }).lean(),
    Order.find().sort({ createdAt: -1 }).limit(5),
    Order.aggregate([
      { $match: { status: 'Delivered', createdAt: { $gte: today, $lt: tomorrow } } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ]),
  ]);

  // Delivered order value (COD collected) per store day, oldest first, zero-filled.
  const sales = Array.from({ length: days }, (_, i) => ({ date: storeDayKey(addDays(salesFrom, i)), total: 0, orders: 0 }));
  const byKey = Object.fromEntries(sales.map((s) => [s.date, s]));
  for (const o of salesRows) {
    const s = byKey[storeDayKey(o.createdAt)];
    if (s) {
      s.total += o.total;
      s.orders += 1;
    }
  }

  const staffIds = [...new Set(recent.map((o) => o.deliveryPersonId).filter(Boolean))];
  const staff = await User.find({ _id: { $in: staffIds } }, { name: 1 }).lean();
  const staffName = Object.fromEntries(staff.map((s) => [s._id, s.name]));

  const enquiries = { New: 0, Contacted: 0, Closed: 0 };
  enquiryRows.forEach((r) => (enquiries[r._id] = r.n));

  res.json({
    orders: {
      total: Object.values(all).reduce((a, b) => a + b, 0),
      byStatus: all,
      new: all.Placed, // waiting for accept / reject
      active: ACTIVE_STATUSES.reduce((s, k) => s + all[k], 0),
    },
    today: {
      orders: Object.values(todays).reduce((a, b) => a + b, 0),
      byStatus: todays,
      revenue: todayRevenue[0]?.total || 0,
    },
    customers: { total: totalCustomers, newToday: newCustomersToday },
    enquiries: { total: enquiries.New + enquiries.Contacted + enquiries.Closed, ...enquiries },
    sales,
    recentOrders: recent.map((o) => ({ ...o.toJSON(), deliveryPersonName: staffName[o.deliveryPersonId] || null })),
  });
});

export default router;
