import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../lib/orderFlow.js';
import { toJSON } from './plugins.js';

export const PAYMENT_METHODS = ['COD', 'Online'];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

const itemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true }, // copied at order time
    price: { type: Number, required: true }, // copied at order time
    qty: { type: Number, required: true, min: 1 },
    size: { type: String, default: '' }, // chosen size; `name` already includes it: "T-Shirt (XL)"
    comboName: { type: String, default: '' }, // set when picked in a combo offer; `price` is its share of the combo price
    vendorId: { type: String, default: null }, // product's vendor at order time (null = Click Mart 24's own)
    commissionPercent: { type: Number, default: 0 }, // rate at order time, vendor items only
    commission: { type: Number, default: 0 }, // rupees for this line; never sent to customers (see lib/commission.js)
  },
  { _id: false },
);

const addressSchema = new mongoose.Schema(
  {
    id: String, // saved address id, if it came from the customer's list
    label: String,
    name: String,
    phone: String,
    house: String,
    area: String,
    line: { type: String, required: true }, // one-line address (see addressLine() in middleware/validate.js)
    city: String,
    state: String,
    pincode: String,
    lat: Number,
    lng: Number,
  },
  { _id: false },
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: '' }, // "Customer", "Admin", delivery person's name...
    byUserId: { type: String, default: null },
    note: { type: String },
  },
  { _id: false },
);

// The customer asked to cancel after the store had accepted; the admin approves or declines.
const cancelRequestSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['pending', 'approved', 'declined'], default: 'pending' },
    reason: { type: String, default: '' },
    note: { type: String, default: '' }, // the store's answer when declined
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

// `_id` is the human order number, e.g. "CM24048" (see lib/orderNumber.js).
const orderSchema = new mongoose.Schema(
  {
    _id: { type: String },
    customerId: { type: String, ref: 'User', default: null, index: true },
    customerName: { type: String, default: '' },
    phone: { type: String, default: '' },
    address: { type: addressSchema, required: true },
    notes: { type: String, default: '' },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    // Extra charges at order time (rain, festival...), already in `total`.
    surcharges: { type: [new mongoose.Schema({ name: String, amount: Number }, { _id: false })], default: [] },
    distanceKm: { type: Number, default: null }, // shop to address; null when unknown
    riderPayout: { type: Number, default: 0 }, // the rider's earning for this delivery; never sent to customers
    couponCode: { type: String, default: '' },
    discount: { type: Number, default: 0 }, // from the coupon, already taken off `total`
    referrerId: { type: String, default: null }, // owner of the referral code used; never sent to customers
    total: { type: Number, required: true },
    stockTaken: { type: [new mongoose.Schema({ productId: String, qty: Number }, { _id: false })], default: [] }, // given back on cancel
    // COD: paymentStatus stays "pending" until the order is Delivered (cash collected), then "paid".
    // Online (Razorpay): the order is created only after the payment is confirmed, so it starts "paid".
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'COD' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    razorpayOrderId: { type: String, default: null },
    razorpayPaymentId: { type: String, default: null, index: { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } } },
    paidAt: { type: Date, default: null },
    status: { type: String, enum: ORDER_STATUSES, default: 'Placed', index: true },
    cancelRequest: { type: cancelRequestSchema, default: null },
    deliveryPersonId: { type: String, ref: 'User', default: null, index: true },
    // Vendors whose products are in this order (from items[].vendorId); the vendor panel lists orders by it.
    vendorIds: { type: [String], default: [], index: true },
    history: { type: [historySchema], default: [] },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: { createdAt: false, updatedAt: true }, toJSON },
);

orderSchema.pre('validate', function setVendorIds() {
  this.vendorIds = [...new Set((this.items || []).map((i) => i.vendorId).filter(Boolean))];
});

export const Order = mongoose.model('Order', orderSchema);
