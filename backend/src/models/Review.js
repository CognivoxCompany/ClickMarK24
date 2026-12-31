import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

// A customer's rating of one product of a delivered order. Hidden reviews are kept but not shown in the app.
const reviewSchema = new mongoose.Schema(
  {
    _id: stringId('r'),
    customerId: { type: String, ref: 'User', default: null, index: true },
    customerName: { type: String, default: '' }, // copied when written
    productId: { type: String, ref: 'Product', required: true, index: true },
    productName: { type: String, required: true },
    orderId: { type: String, ref: 'Order', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, default: '' },
    hidden: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { toJSON },
);
reviewSchema.index({ orderId: 1, productId: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
