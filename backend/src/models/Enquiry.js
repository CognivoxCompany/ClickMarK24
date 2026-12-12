import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

export const ENQUIRY_STATUSES = ['New', 'Contacted', 'Closed'];

const enquirySchema = new mongoose.Schema(
  {
    _id: stringId('e'),
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    message: { type: String, default: '' },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'New', index: true },
    notes: { type: String, default: '' }, // admin's private notes
    customerId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: { createdAt: false, updatedAt: true }, toJSON },
);

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
