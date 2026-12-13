import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../lib/orderFlow.js';
import { toJSON } from './plugins.js';

const itemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true }, // copied at order time
    price: { type: Number, required: true }, // copied at order time
    qty: { type: Number, required: true, min: 1 },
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
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['COD'], default: 'COD' },
    status: { type: String, enum: ORDER_STATUSES, default: 'Placed', index: true },
    deliveryPersonId: { type: String, ref: 'User', default: null, index: true },
    history: { type: [historySchema], default: [] },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: { createdAt: false, updatedAt: true }, toJSON },
);

export const Order = mongoose.model('Order', orderSchema);
