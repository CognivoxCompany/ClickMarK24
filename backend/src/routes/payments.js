import express, { Router } from 'express';
import { checkWebhookSignature } from '../lib/razorpay.js';
import { Checkout } from '../models/Checkout.js';
import { markCheckoutFailed, placePaidCheckout } from '../services/orders.js';
import { env } from '../config/env.js';

// Razorpay webhooks (/api/payments/razorpay/webhook). Mounted before express.json() in app.js, because the
// signature is over the exact raw body.
// Razorpay dashboard → Webhooks: URL https://api.clickmark24.in/api/payments/razorpay/webhook,
// secret = RAZORPAY_WEBHOOK_SECRET, events: payment.captured, payment.failed.
//
// Razorpay may send an event more than once and in any order; every handler here is idempotent
// (placing an order from a checkout happens once, a failure never overrides a paid checkout).
const router = Router();

router.post('/razorpay/webhook', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!checkWebhookSignature(raw, req.get('x-razorpay-signature'))) {
    return res.status(400).json({ error: { message: 'Invalid signature' } });
  }

  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON' } });
  }

  const payment = event?.payload?.payment?.entity;
  if (!payment?.order_id) return res.json({ ok: true, ignored: event?.event || 'unknown' });

  const checkout = await Checkout.findOne({ razorpayOrderId: payment.order_id });
  if (!checkout) return res.json({ ok: true, ignored: 'unknown order' });

  if (event.event === 'payment.captured') {
    if (payment.amount !== checkout.amount || (payment.currency && payment.currency !== 'INR')) {
      if (!env.isTest) console.error(`Razorpay amount mismatch for ${payment.order_id}: paid ${payment.amount}, expected ${checkout.amount}`);
      return res.json({ ok: true, ignored: 'amount mismatch' });
    }
    const order = await placePaidCheckout(checkout, payment.id);
    return res.json({ ok: true, orderId: order._id });
  }

  if (event.event === 'payment.failed') {
    await markCheckoutFailed(payment.order_id, payment.error_description || payment.error_reason || 'Payment failed');
    return res.json({ ok: true });
  }

  res.json({ ok: true, ignored: event.event });
});

export default router;
