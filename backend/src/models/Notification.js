import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

export const NOTIFICATION_TYPES = ['info', 'offer', 'alert']; // what an admin can send
const NOTICE_TYPES = ['order', 'product', 'review', 'account']; // written by the server for one person
export const AUDIENCES = ['customers', 'delivery', 'vendors', 'everyone'];

// Either an announcement (userId null) to everyone in `audience`, or a notice for one rider or vendor
// (services/notices.js). Sent as a push where there is one, and listed in the app until it expires.
const notificationSchema = new mongoose.Schema(
  {
    _id: stringId('n'),
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: [...NOTIFICATION_TYPES, ...NOTICE_TYPES], default: 'info' },
    audience: { type: String, enum: AUDIENCES, default: 'customers' },
    userId: { type: String, default: null, index: true },
    orderId: { type: String, default: undefined }, // what a notice is about
    productId: { type: String, default: undefined },
    expiresAt: { type: Date, default: null }, // null = stays
    removeAt: { type: Date, default: undefined, index: { expireAfterSeconds: 0 } }, // MongoDB deletes old notices
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { toJSON },
);

export const Notification = mongoose.model('Notification', notificationSchema);

export const notExpired = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });

const AUDIENCE_OF_ROLE = { customer: 'customers', delivery: 'delivery', vendor: 'vendors' };
export const ROLE_OF_AUDIENCE = { customers: ['customer'], delivery: ['delivery'], vendors: ['vendor'], everyone: ['customer', 'delivery', 'vendor'] };

// What one person sees: their own notices and the announcements for their role.
// (Announcements saved before there were audiences have none: they are for customers.)
export const forUser = (user) => {
  const others = Object.values(AUDIENCE_OF_ROLE).filter((a) => a !== AUDIENCE_OF_ROLE[user.role]);
  const audience = user.role === 'customer' ? { $nin: others } : { $in: [AUDIENCE_OF_ROLE[user.role], 'everyone'] };
  return { $or: [{ userId: user._id }, { userId: null, audience }] };
};
