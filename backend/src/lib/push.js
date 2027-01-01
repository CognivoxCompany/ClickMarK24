import { getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { firebaseAuth, hasServiceAccount } from './firebase.js';

// Push notifications to the customer and vendor apps with Firebase Cloud Messaging (free).
// Needs the Firebase service-account key on the server (FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY,
// or FIREBASE_SERVICE_ACCOUNT_PATH). Without it nothing is sent and nothing fails.
// The app registers its token with PUT /api/customer/push-token or PUT /api/vendor/push-token (routes/shared/pushToken.js).

export const MAX_TOKENS_PER_USER = 10; // one per phone the person is signed in on

// Errors that mean the token is dead (app uninstalled, data cleared): remove it from the user.
const DEAD_TOKEN = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);

let sender = null; // test override

const defaultSender = async (message) => {
  if (!hasServiceAccount()) return null;
  firebaseAuth(); // initializes the Firebase app with the service account
  return getMessaging(getApps()[0]).sendEachForMulticast(message);
};

const sendToTokens = async (tokens, { title, body, data = {} }) => {
  if (!tokens.length) return;
  const res = await (sender || defaultSender)({
    tokens,
    notification: { title, body },
    data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    android: { priority: 'high', notification: { channelId: 'orders', sound: 'default' } },
  });
  if (!res?.responses) return;
  const dead = tokens.filter((_, i) => !res.responses[i].success && DEAD_TOKEN.has(res.responses[i].error?.code));
  if (dead.length) await User.updateMany({ fcmTokens: { $in: dead } }, { $pull: { fcmTokens: { $in: dead } } });
};

// Sends { title, body, data } to every phone of a user. Never throws: a failed push must not fail the request.
export const pushToUser = async (userId, { title, body, data = {} }) => {
  try {
    if (!userId) return;
    const user = await User.findById(userId, { fcmTokens: 1 });
    await sendToTokens(user?.fcmTokens || [], { title, body, data });
  } catch (err) {
    if (!env.isTest) console.error('Push notification failed:', err?.message || err);
  }
};

// Sends to everyone with an app in these roles. Never throws.
export const pushToRoles = async (roles, msg) => {
  try {
    const tokens = [...new Set(await User.distinct('fcmTokens', { role: { $in: roles }, active: true }))].filter(Boolean);
    for (let i = 0; i < tokens.length; i += 500) await sendToTokens(tokens.slice(i, i + 500), msg); // 500 = Firebase's limit
  } catch (err) {
    if (!env.isTest) console.error('Push notification failed:', err?.message || err);
  }
};

// A new coupon.
export const pushToAllCustomers = (msg) => pushToRoles(['customer'], msg);

// What the customer is told when their order moves. Statuses not listed send nothing.
export const orderStatusMessage = (order, riderName) => {
  const id = `#${order._id}`;
  const refund = order.paymentMethod === 'Online' && order.paymentStatus === 'paid' ? ' Your online payment will be refunded.' : '';
  switch (order.status) {
    case 'Accepted':
      return { title: 'Order accepted', body: `The store has accepted your order ${id}.` };
    case 'Preparing':
      return { title: 'Preparing your order', body: `Your order ${id} is being prepared.` };
    case 'Picked Up':
      return { title: 'Order picked up', body: `${riderName || 'Your delivery partner'} has picked up your order ${id}.` };
    case 'Out for Delivery':
      return { title: 'Out for delivery', body: `Your order ${id} is on the way.` };
    case 'Delivered':
      return { title: 'Order delivered', body: `Your order ${id} has been delivered. Enjoy!` };
    case 'Rejected':
      return { title: 'Order not accepted', body: `Sorry, the store couldn't accept your order ${id}.${refund}` };
    case 'Cancelled':
      return { title: 'Order cancelled', body: `Your order ${id} has been cancelled by the store.${refund}` };
    default:
      return null;
  }
};

// Called after an order's status changed (by the admin or the delivery person).
export const notifyOrderStatus = async (order, riderName) => {
  const msg = orderStatusMessage(order, riderName);
  if (!msg || !order.customerId) return;
  await pushToUser(order.customerId, { ...msg, data: { type: 'order', orderId: order._id, status: order.status } });
};

// Test hook: replace the FCM call (null restores it).
export const __setPushSenderForTests = (fn) => {
  sender = fn;
};
