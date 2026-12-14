import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { ApiError } from './errors.js';

// Razorpay online payments. Docs: https://razorpay.com/docs/payments/server-integration/nodejs/

export const onlinePaymentsEnabled = () => Boolean(env.razorpay.keyId && env.razorpay.keySecret);

const hmacHex = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');

// Constant-time compare of two hex strings (false for missing or different-length values).
const sameHex = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !/^[0-9a-f]+$/i.test(b)) return false;
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
};

// Checkout success: razorpay_signature = HMAC-SHA256(order_id + "|" + payment_id, key secret).
export const checkPaymentSignature = ({ orderId, paymentId, signature }, secret = env.razorpay.keySecret) =>
  Boolean(secret && orderId && paymentId) && sameHex(hmacHex(secret, `${orderId}|${paymentId}`), signature);

// Webhooks: X-Razorpay-Signature = HMAC-SHA256(raw request body, webhook secret).
export const checkWebhookSignature = (rawBody, signature, secret = env.razorpay.webhookSecret) =>
  Boolean(secret && rawBody?.length) && sameHex(hmacHex(secret, rawBody), signature);

let client;
const getClient = () => {
  if (!onlinePaymentsEnabled()) throw new ApiError(503, 'Online payment is not available right now. Please choose Cash on Delivery.');
  client ||= new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });
  return client;
};

// The Razorpay calls the server makes. Tests replace `gateway.createOrder` so they never reach Razorpay.
export const gateway = {
  // amount in paise. Returns Razorpay's order ({ id: "order_...", amount, currency, ... }).
  createOrder: async ({ amount, receipt, notes }) => {
    try {
      return await getClient().orders.create({ amount, currency: 'INR', receipt, notes });
    } catch (err) {
      if (err instanceof ApiError) throw err;
      console.error('Razorpay order create failed:', err?.error || err);
      throw new ApiError(502, 'Could not start the online payment. Please try again or choose Cash on Delivery.');
    }
  },
};
