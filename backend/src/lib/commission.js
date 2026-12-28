// Click Mart 24's commission on vendor sales. The rate is copied into each order line when the order is placed,
// so changing a rate later doesn't change old orders.
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const rateFor = (vendor, settings) => vendor?.commissionPercent ?? settings.commissionPercent ?? 0;

export const commissionOn = (amount, percent) => round2((amount * percent) / 100);

// Order JSON without the commission fields, for customers and delivery staff.
export const withoutCommission = (order) => ({
  ...order,
  items: (order.items || []).map(({ commission: _c, commissionPercent: _p, ...item }) => item),
});

// Aggregation: delivered sales and commission per vendor → { [vendorId]: { sales, commission, payable } }
export const vendorEarnings = async (Order, vendorIds) => {
  const rows = await Order.aggregate([
    { $match: { vendorIds: { $in: vendorIds }, status: 'Delivered' } },
    { $unwind: '$items' },
    { $match: { 'items.vendorId': { $in: vendorIds } } },
    {
      $group: {
        _id: '$items.vendorId',
        sales: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
        commission: { $sum: { $ifNull: ['$items.commission', 0] } },
      },
    },
  ]);
  return Object.fromEntries(
    rows.map((r) => [r._id, { sales: round2(r.sales), commission: round2(r.commission), payable: round2(r.sales - r.commission) }]),
  );
};
export const NO_EARNINGS = { sales: 0, commission: 0, payable: 0 };
