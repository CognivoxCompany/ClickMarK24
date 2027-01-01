import { badRequest, notFound } from '../lib/errors.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { noticeTo } from './notices.js';

// Average (one decimal) and number of the visible reviews, stored on the product so lists don't have to count.
export const refreshRating = async (productId) => {
  const [r] = await Review.aggregate([{ $match: { productId, hidden: false } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]);
  await Product.updateOne({ _id: productId }, { $set: { rating: r ? Math.round(r.avg * 10) / 10 : 0, ratingCount: r?.n || 0 } });
};

// Writes the customer's review of a product they received, or changes the one they already wrote for that order.
export const saveReview = async (user, { orderId, productId, rating, text }) => {
  const order = await Order.findOne({ _id: orderId, customerId: user._id });
  if (!order) throw notFound('Order');
  if (order.status !== 'Delivered') throw badRequest('You can rate the items once the order is delivered');
  const item = order.items.find((i) => i.productId === productId);
  if (!item) throw badRequest('This product is not in that order');
  const isNew = !(await Review.exists({ orderId, productId }));
  const review = await Review.findOneAndUpdate(
    { orderId, productId },
    { $set: { rating, text }, $setOnInsert: { customerId: user._id, customerName: user.name || 'Customer', productName: item.name } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  await refreshRating(productId);
  if (isNew) await noticeTo(item.vendorId, { type: 'review', title: `${rating}★ for ${item.name}`, message: text || 'A customer rated your product.', productId });
  return review;
};
