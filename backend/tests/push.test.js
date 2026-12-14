import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { as, reset, start, stop } from './helpers.js';

const { __setPushSenderForTests } = await import('../src/lib/push.js');
const { User } = await import('../src/models/User.js');

// Stand-in for Firebase Cloud Messaging: records messages; tokens starting with "dead" are "not registered".
let sent = [];
__setPushSenderForTests(async (message) => {
  sent.push(message);
  return {
    responses: message.tokens.map((t) =>
      t.startsWith('dead') ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true },
    ),
  };
});

before(start);
after(async () => {
  __setPushSenderForTests(null);
  await stop();
});
beforeEach(async () => {
  sent = [];
  await reset();
});

const me = () => as('customer', 'u-1');
const token = (s) => `${s}-${'x'.repeat(30)}`;
const home = { label: 'Home', name: 'Rohit Sharma', phone: '9876543210', house: 'H.No. 12', area: 'Sector 62' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Notifications are sent in the background: wait until `n` have gone out (or 3 s), then a little more.
const flush = async (n = 0) => {
  for (let i = 0; i < 60 && sent.length < n; i++) await sleep(50);
  await sleep(150);
};

describe('push notifications', () => {
  it('registers, moves and removes phone tokens', async () => {
    await me().put('/api/customer/push-token').send({ token: token('phoneA') }).expect(204);
    await me().put('/api/customer/push-token').send({ token: token('phoneA') }).expect(204); // no duplicate
    assert.deepEqual((await User.findById('u-1')).fcmTokens, [token('phoneA')]);

    // Same phone, another account signs in: the token moves.
    await as('customer', 'u-2').put('/api/customer/push-token').send({ token: token('phoneA') }).expect(204);
    assert.deepEqual((await User.findById('u-1')).fcmTokens, []);
    assert.deepEqual((await User.findById('u-2')).fcmTokens, [token('phoneA')]);

    await as('customer', 'u-2').delete('/api/customer/push-token').send({ token: token('phoneA') }).expect(204);
    assert.deepEqual((await User.findById('u-2')).fcmTokens, []);
    await me().put('/api/customer/push-token').send({ token: 'short' }).expect(400);
  });

  it('notifies the customer when the store and the rider move the order, and drops dead tokens', async () => {
    await me().put('/api/customer/push-token').send({ token: token('good') }).expect(204);
    await me().put('/api/customer/push-token').send({ token: token('dead') }).expect(204);
    const o = (await me().post('/api/customer/orders').send({ items: [{ productId: 'p-1', qty: 3 }], address: home }).expect(201)).body;
    await flush();
    assert.equal(sent.length, 0, 'placing an order sends nothing');

    await as('admin').post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await flush(1);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].notification.title, 'Order accepted');
    assert.deepEqual(sent[0].data, { type: 'order', orderId: o.id, status: 'Accepted' });
    assert.equal(sent[0].android.notification.channelId, 'orders');
    assert.deepEqual((await User.findById('u-1')).fcmTokens, [token('good')], 'dead token removed');

    await as('admin').patch(`/api/admin/orders/${o.id}/status`).send({ status: 'Preparing' }).expect(200);
    await as('admin').patch(`/api/admin/orders/${o.id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    await as('delivery', 'd-1').patch(`/api/delivery/orders/${o.id}/status`).send({ status: 'Picked Up' }).expect(200);
    await flush(3);
    assert.deepEqual(sent.map((m) => m.data.status), ['Accepted', 'Preparing', 'Picked Up']);
    assert.match(sent[2].notification.body, /has picked up your order/);
    assert.deepEqual(sent[2].tokens, [token('good')]);
  });

  it('sends nothing to customers without a token, and a failing push never fails the request', async () => {
    const o = (await me().post('/api/customer/orders').send({ items: [{ productId: 'p-1', qty: 3 }], address: home }).expect(201)).body;
    await as('admin').post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await flush();
    assert.equal(sent.length, 0);

    await me().put('/api/customer/push-token').send({ token: token('good') }).expect(204);
    __setPushSenderForTests(async () => {
      throw new Error('FCM down');
    });
    try {
      await as('admin').patch(`/api/admin/orders/${o.id}/status`).send({ status: 'Preparing' }).expect(200);
      await flush();
    } finally {
      __setPushSenderForTests(async (m) => {
        sent.push(m);
        return { responses: m.tokens.map(() => ({ success: true })) };
      });
    }
  });
});
