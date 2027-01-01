import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

// One message of the support chat. A conversation is all messages of one person:
// a customer, or a delivery person or vendor (then `customerId` is their user id and from: 'customer' means them).
const supportMessageSchema = new mongoose.Schema(
  {
    _id: stringId('m'),
    customerId: { type: String, ref: 'User', required: true },
    from: { type: String, enum: ['customer', 'admin'], required: true },
    text: { type: String, default: '' },
    image: { type: String, default: '' },
    read: { type: Boolean, default: false }, // seen by the other side
    createdAt: { type: Date, default: Date.now },
  },
  { toJSON },
);
supportMessageSchema.index({ customerId: 1, createdAt: -1 });

export const SupportMessage = mongoose.model('SupportMessage', supportMessageSchema);
