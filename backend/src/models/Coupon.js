import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

export const DISCOUNT_TYPES = ['percentage', 'flat'];

// A discount code. Each customer can use a code once (services/coupons.js).
const couponSchema = new mongoose.Schema(
  {
    _id: stringId('cp'),
    title: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true }, // upper case, no spaces
    discountType: { type: String, enum: DISCOUNT_TYPES, default: 'percentage' },
    discountValue: { type: Number, required: true, min: 1 }, // % or rupees
    minimumOrder: { type: Number, default: 0, min: 0 },
    expiryDate: { type: String, required: true }, // last valid day, YYYY-MM-DD in the store's timezone
    active: { type: Boolean, default: true },
    userId: { type: String, default: null, index: true }, // set = only for this customer (referral reward)
  },
  { timestamps: true, toJSON },
);

export const Coupon = mongoose.model('Coupon', couponSchema);
