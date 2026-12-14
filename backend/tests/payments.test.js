import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { app, as, request, reset, start, stop } from './helpers.js';

const { gateway, checkPaymentSignature, checkWebhookSignature } = await import('../src/lib/razorpay.js');
const { Checkout } = await import('../src/models/Checkout.js');
const { Order } = await import('../src/models/Order.js');

// Same secrets as tests/helpers.js.
const KEY_SECRET = 'test_key_secret';
const WEBHOOK_SECRET = 'test_webhook_secret';
const sign = (secret, data) => createHmac('sha256', secret).update(data).digest('hex');

// Stand-in for Razorpay's Orders API.
let created = [];
let rzpSeq = 0;
gateway.createOrder = async ({ amount, receipt, notes }) => {
  const o = { id: `order_TEST${++rzpSeq}`, amount, currency: 'INR', receipt, notes, status: 'created' };
  created.push(o);
  return o;
};

before(start);
after(stop);
beforeEach(async () => {
  created = [];
  await reset();
  await Checkout.deleteMany({});
});

const me = () => as('customer', 'u-1');
const home = { label: 'Home', name: 'Rohit Sharma', phone: '9876543210', house: 'H.No. 12', area: 'Sector 62', city: 'Noida', state: 'Uttar Pradesh', pincode: '201301' };
const cart = { items: [{ productId: 'p-1', qty: 2, price: 1 }, { productId: 'p-9', qty: 1 }], address: home }; // ₹70 + ₹10 delivery

const startPayment = async (body = cart) => {
  const res = await me().post('/api/customer/orders/online').send(body);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};
const successFor = (rzpOrderId, paymentId = 'pay_TEST1') => ({
  razorpay_order_id: rzpOrderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: sign(KEY_SECRET, `${rzpOrderId}|${paymentId}`),
});
const webhook = (event, payment, secret = WEBHOOK_SECRET) => {
  const raw = JSON.stringify({ entity: 'event', event, payload: { payment: { entity: payment } } });
  return request(app)
    .post('/api/payments/razorpay/webhook')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', sign(secret, raw))
    .send(raw);
};

describe('signature helpers', () => {
  it('accepts the documented HMAC-SHA256 signatures and rejects anything else', () => {
    const good = { orderId: 'order_A', paymentId: 'pay_B', signature: sign(KEY_SECRET, 'order_A|pay_B') };
    assert.equal(checkPaymentSignature(good, KEY_SECRET), true);
    assert.equal(checkPaymentSignature({ ...good, paymentId: 'pay_C' }, KEY_SECRET), false);
    assert.equal(checkPaymentSignature({ ...good, signature: good.signature.replace(/.$/, (c) => (c === '0' ? '1' : '0')) }, KEY_SECRET), false);
    assert.equal(checkPaymentSignature({ ...good, signature: 'not-hex' }, KEY_SECRET), false);
    assert.equal(checkPaymentSignature({ ...good, signature: '' }, KEY_SECRET), false);
    assert.equal(checkPaymentSignature(good, ''), false); // no secret configured → never valid

    const raw = Buffer.from('{"event":"payment.captured"}');
    assert.equal(checkWebhookSignature(raw, sign(WEBHOOK_SECRET, raw), WEBHOOK_SECRET), true);
    assert.equal(checkWebhookSignature(raw, sign('other', raw), WEBHOOK_SECRET), false);
    assert.equal(checkWebhookSignature(Buffer.from('{"event":"payment.captured" }'), sign(WEBHOOK_SECRET, raw), WEBHOOK_SECRET), false);
  });
});

describe('online payment (Razorpay)', () => {
  it('offers online payment in the store settings', async () => {
    const res = await request(app).get('/api/customer/store').expect(200);
    assert.deepEqual(res.body.paymentMethods, ['COD', 'Online']);
  });

  it('prices the Razorpay order on the server and places a paid order after a valid signature', async () => {
    const before = await Order.countDocuments();
    const p = await startPayment();
    assert.equal(p.amount, 8000); // paise, from the database prices (the app's price: 1 is ignored)
    assert.equal(p.total, 80);
    assert.equal(p.keyId, 'rzp_test_dummykey');
    assert.equal(created[0].amount, 8000);
    assert.equal(await Order.countDocuments(), before, 'no order until the payment is confirmed');

    const res = await me().post('/api/customer/orders/online/verify').send(successFor(p.razorpayOrderId));
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const o = res.body;
    assert.equal(o.paymentMethod, 'Online');
    assert.equal(o.paymentStatus, 'paid');
    assert.equal(o.razorpayOrderId, p.razorpayOrderId);
    assert.equal(o.razorpayPaymentId, 'pay_TEST1');
    assert.equal(o.total, 80);
    assert.equal(o.status, 'Placed');
    assert.equal(o.customerId, 'u-1');
    assert.match(o.id, /^CM\d+$/);

    // Shown to the admin like any order, with the payment fields.
    const admin = (await as('admin').get(`/api/admin/orders/${o.id}`).expect(200)).body;
    assert.equal((admin.order || admin).paymentStatus, 'paid');

    // Repeating verify (app retry) gives the same order, not a second one.
    const again = (await me().post('/api/customer/orders/online/verify').send(successFor(p.razorpayOrderId)).expect(201)).body;
    assert.equal(again.id, o.id);
    assert.equal(await Order.countDocuments(), before + 1);
  });

  it('rejects a tampered signature and places nothing', async () => {
    const before = await Order.countDocuments();
    const p = await startPayment();
    const s = successFor(p.razorpayOrderId);
    await me().post('/api/customer/orders/online/verify').send({ ...s, razorpay_signature: sign('wrong-secret', `${p.razorpayOrderId}|pay_TEST1`) }).expect(400);
    await me().post('/api/customer/orders/online/verify').send({ ...s, razorpay_payment_id: 'pay_OTHER' }).expect(400);
    await me().post('/api/customer/orders/online/verify').send({ ...s, razorpay_order_id: 'order_UNKNOWN' }).expect(404);
    // Someone else's payment is a 404 for me.
    await as('customer', 'u-2').post('/api/customer/orders/online/verify').send(s).expect(404);
    assert.equal(await Order.countDocuments(), before);
    assert.equal((await Checkout.findOne({ razorpayOrderId: p.razorpayOrderId })).orderId, null);
  });

  it('refuses bad carts before talking to Razorpay', async () => {
    await me().post('/api/customer/orders/online').send({ items: [{ productId: 'p-11', qty: 1 }], address: home }).expect(409);
    await me().post('/api/customer/orders/online').send({ items: [{ productId: 'p-12', qty: 1 }], address: home }).expect(400);
    assert.equal(created.length, 0);
  });

  it('places the order from the payment.captured webhook once, even if it arrives several times or with verify', async () => {
    const before = await Order.countDocuments();
    const p = await startPayment();
    const payment = { id: 'pay_HOOK1', order_id: p.razorpayOrderId, amount: 8000, currency: 'INR', status: 'captured' };

    const [a, b] = await Promise.all([webhook('payment.captured', payment), webhook('payment.captured', payment)]);
    assert.equal(a.status, 200, JSON.stringify(a.body));
    assert.equal(b.status, 200, JSON.stringify(b.body));
    assert.equal(a.body.orderId, b.body.orderId);
    const v = (await me().post('/api/customer/orders/online/verify').send(successFor(p.razorpayOrderId, 'pay_HOOK1')).expect(201)).body;
    assert.equal(v.id, a.body.orderId);
    assert.equal(await Order.countDocuments(), before + 1);
    const o = await Order.findById(a.body.orderId);
    assert.equal(o.paymentStatus, 'paid');
    assert.equal(o.razorpayPaymentId, 'pay_HOOK1');
  });

  it('rejects webhooks with a bad signature and ignores wrong amounts', async () => {
    const before = await Order.countDocuments();
    const p = await startPayment();
    const payment = { id: 'pay_X', order_id: p.razorpayOrderId, amount: 8000, currency: 'INR' };
    await webhook('payment.captured', payment, 'wrong-secret').expect(400);
    await request(app).post('/api/payments/razorpay/webhook').set('Content-Type', 'application/json').send('{}').expect(400); // no signature
    const res = await webhook('payment.captured', { ...payment, amount: 100 }).expect(200);
    assert.equal(res.body.ignored, 'amount mismatch');
    assert.equal(await Order.countDocuments(), before);
  });

  it('marks failed payments without placing an order, and a later success still places it', async () => {
    const before = await Order.countDocuments();
    const p = await startPayment();
    await webhook('payment.failed', { id: 'pay_F1', order_id: p.razorpayOrderId, amount: 8000, error_description: 'Card declined' }).expect(200);
    let c = await Checkout.findOne({ razorpayOrderId: p.razorpayOrderId });
    assert.equal(c.status, 'failed');
    assert.equal(c.failureReason, 'Card declined');
    await me().post('/api/customer/orders/online/failed').send({ razorpay_order_id: p.razorpayOrderId, reason: 'cancelled' }).expect(200);
    assert.equal(await Order.countDocuments(), before);

    // Customer retries in the same Razorpay checkout and pays.
    await me().post('/api/customer/orders/online/verify').send(successFor(p.razorpayOrderId, 'pay_OK2')).expect(201);
    c = await Checkout.findOne({ razorpayOrderId: p.razorpayOrderId });
    assert.equal(c.status, 'paid');
    // A late failure event never overrides the paid checkout.
    await webhook('payment.failed', { id: 'pay_F1', order_id: p.razorpayOrderId, amount: 8000 }).expect(200);
    assert.equal((await Checkout.findOne({ razorpayOrderId: p.razorpayOrderId })).status, 'paid');
    assert.equal(await Order.countDocuments(), before + 1);
  });

  it('keeps Cash on Delivery unchanged, and marks COD paid on delivery', async () => {
    const o = (await me().post('/api/customer/orders').send(cart).expect(201)).body;
    assert.equal(o.paymentMethod, 'COD');
    assert.equal(o.paymentStatus, 'pending');
    assert.equal(created.length, 0);
    const admin = as('admin');
    await admin.patch(`/api/admin/orders/${o.id}/status`).send({ status: 'Accepted' }).expect(200);
    await admin.patch(`/api/admin/orders/${o.id}/status`).send({ status: 'Preparing' }).expect(200);
    await admin.patch(`/api/admin/orders/${o.id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    for (const status of ['Picked Up', 'Out for Delivery', 'Delivered']) {
      await as('delivery', 'd-1').patch(`/api/delivery/orders/${o.id}/status`).send({ status }).expect(200);
    }
    assert.equal((await Order.findById(o.id)).paymentStatus, 'paid');
  });
});
