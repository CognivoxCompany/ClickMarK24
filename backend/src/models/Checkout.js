import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

// An online-payment checkout: the cart priced on the server and the Razorpay order the app pays.
// The real Order is created only once the payment is confirmed (signature from the app, or the
// payment.captured webhook), so unpaid attempts never reach the admin's order list.
const checkoutSchema = new mongoose.Schema(
  {
    _id: stringId('co'),
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, default: '' },
    phone: { type: String, default: '' },
    address: { type: mongoose.Schema.Types.Mixed, required: true },
    notes: { type: String, default: '' },
    items: { type: [mongoose.Schema.Types.Mixed], required: true }, // [{ productId, name, price, qty }]
    subtotal: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    surcharges: { type: [mongoose.Schema.Types.Mixed], default: [] }, // [{ name, amount }]
    distanceKm: { type: Number, default: null },
    riderPayout: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    discount: { type: Number, default: 0 },
    referrerId: { type: String, default: null },
    total: { type: Number, required: true }, // rupees
    amount: { type: Number, required: true }, // paise, as sent to Razorpay
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: null },
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
    failureReason: { type: String, default: '' },
    orderId: { type: String, default: null }, // our order number (e.g. "CM24049") once placed
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: false, updatedAt: true }, toJSON },
);

export const Checkout = mongoose.model('Checkout', checkoutSchema);
