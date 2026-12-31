import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

export const NOTIFICATION_TYPES = ['info', 'offer', 'alert'];

// An announcement to every customer: sent as a push and listed in the app until it expires.
const notificationSchema = new mongoose.Schema(
  {
    _id: stringId('n'),
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: 'info' },
    expiresAt: { type: Date, default: null }, // null = stays
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { toJSON },
);

export const Notification = mongoose.model('Notification', notificationSchema);

export const notExpired = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });
