import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';
import { __setPushSenderForTests } from '../src/lib/push.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { Review } from '../src/models/Review.js';
import { User } from '../src/models/User.js';

// Reviews, announcements to all customers, cancel requests and refunds.
before(start);
after(stop);
beforeEach(async () => {
  await reset();
  await as('admin').put('/api/admin/settings').send({ minOrderValue: 0, deliveryCharge: 0, isOpen: true }).expect(200);
});

const admin = as('admin');
const me = as('customer', 'u-1');
const other = as('customer', 'u-2');
const address = { house: 'House 12', name: 'Rohit', phone: '9876543210' };
const place = async (who = me, items = [{ productId: 'p-1', qty: 1 }]) => (await who.post('/api/customer/orders').send({ address, items }).expect(201)).body;
const force = (id, set) => Order.updateOne({ _id: id }, { $set: set });
const delivered = async (who, items) => {
  const o = await place(who, items);
  await force(o.id, { status: 'Delivered' });
  return o;
};
const rate = (o, body, status = 201, who = me) => who.post('/api/customer/reviews').send({ orderId: o.id, productId: 'p-1', rating: 5, ...body }).expect(status);
const rating = async (id = 'p-1') => {
  const p = await Product.findById(id);
  return [p.rating, p.ratingCount];
};

describe('reviews', () => {
  it('only takes a rating for a product of my own delivered order', async () => {
    const o = await place();
    await rate(o, {}, 400);
    await force(o.id, { status: 'Delivered' });
    await rate(o, {}, 404, other);
    await rate(o, { productId: 'p-2' }, 400);
    await rate(o, { rating: 0 }, 400);
    await rate(o, { rating: 6 }, 400);
    await rate(o, {});
    await request(app).get('/api/customer/reviews').expect(401);
  });

  it('keeps one review per product and order; sending it again changes it', async () => {
    const o = await delivered();
    await rate(o, { rating: 2, text: 'Late' });
    await rate(o, { rating: 4, text: 'Better' });
    const list = (await me.get(`/api/customer/reviews?orderId=${o.id}`).expect(200)).body;
    assert.deepEqual(list.map((r) => [r.rating, r.text]), [[4, 'Better']]);
    assert.deepEqual(await rating(), [4, 1]);
    assert.deepEqual((await other.get('/api/customer/reviews')).body, []);
  });

  it('averages, shows first names only, and hides or deletes from the admin', async () => {
    await rate(await delivered(), { rating: 5, text: 'Great' });
    await rate(await delivered(other), { rating: 2, text: 'Cold' }, 201, other);
    assert.deepEqual(await rating(), [3.5, 2]);
    const pub = (await request(app).get('/api/customer/products/p-1/reviews').expect(200)).body;
    assert.equal(pub.length, 2);
    assert.ok(pub.every((r) => !r.name.includes(' ') && !('orderId' in r) && !('customerId' in r)));

    const all = (await admin.get('/api/admin/reviews').expect(200)).body;
    assert.deepEqual([all.total, all.counts[5], all.counts[2], all.average], [2, 1, 1, 3.5]);
    const low = (await admin.get('/api/admin/reviews?rating=2').expect(200)).body;
    assert.deepEqual([low.total, low.counts[5]], [1, 1]);
    assert.equal((await admin.get('/api/admin/reviews?q=great')).body.items[0].text, 'Great');

    const id = low.items[0].id;
    await admin.patch(`/api/admin/reviews/${id}`).send({ hidden: true }).expect(200);
    assert.deepEqual(await rating(), [5, 1]);
    assert.equal((await request(app).get('/api/customer/products/p-1/reviews')).body.length, 1);
    await admin.patch(`/api/admin/reviews/${id}`).send({ hidden: false }).expect(200);
    await admin.delete(`/api/admin/reviews/${id}`).expect(204);
    await admin.delete(`/api/admin/reviews/${id}`).expect(404);
    assert.deepEqual(await rating(), [5, 1]);
    await me.get('/api/admin/reviews').expect(403);
  });

  it('loses the name when the account is deleted', async () => {
    await Order.updateMany({ customerId: 'u-1' }, { $set: { status: 'Delivered' } });
    await rate(await delivered(), {});
    await me.delete('/api/customer/me').expect(204);
    const r = await Review.findOne({ productId: 'p-1' });
    assert.deepEqual([r.customerId, r.customerName], [null, 'Customer']);
  });
});

describe('announcements', () => {
  const send = (body, status = 201) => admin.post('/api/admin/notifications').send({ title: 'Holi sale', message: 'Big discounts today', ...body }).expect(status);
  const unread = async (who = me) => (await who.get('/api/customer/notifications/unread').expect(200)).body.unread;

  it('pushes to customers once and counts as unread until opened', async () => {
    const sent = [];
    __setPushSenderForTests(async (m) => (sent.push(m), { responses: m.tokens.map(() => ({ success: true })) }));
    try {
      await User.updateOne({ _id: 'u-1' }, { $set: { fcmTokens: ['token-1'] } });
      const n = (await send({ type: 'offer' })).body;
      for (let i = 0; i < 50 && !sent.length; i += 1) await new Promise((r) => setTimeout(r, 10));
      assert.deepEqual([sent.length, sent[0].data.type, sent[0].notification.title], [1, 'notification', 'Holi sale']);
      assert.equal(await unread(), 1);
      await admin.put(`/api/admin/notifications/${n.id}`).send({ message: 'Until tonight' }).expect(200);
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(sent.length, 1);
    } finally {
      __setPushSenderForTests(null);
    }
    assert.deepEqual((await me.get('/api/customer/notifications')).body.map((x) => [x.message, x.type, x.read]), [['Until tonight', 'offer', false]]);
    await me.post('/api/customer/notifications/read').expect(204);
    assert.equal(await unread(), 0);
    assert.equal(await unread(other), 1);
    assert.equal((await me.get('/api/customer/notifications')).body[0].read, true);
  });

  it('checks the fields, expires and can be deleted', async () => {
    await send({ title: '' }, 400);
    await send({ expiresAt: '2020-01-01T00:00:00Z' }, 400);
    await send({ expiresAt: new Date(Date.now() + 150).toISOString() });
    const n = (await send({ title: 'Stays' })).body;
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual((await me.get('/api/customer/notifications')).body.map((x) => x.title), ['Stays']);
    assert.equal((await admin.get('/api/admin/notifications')).body.length, 2);
    await admin.delete(`/api/admin/notifications/${n.id}`).expect(204);
    assert.equal(await unread(), 0);
    await me.post('/api/admin/notifications').send({ title: 'Hello', message: 'Hello' }).expect(403);
  });
});

describe('cancel requests and refunds', () => {
  const ask = (o, status = 200, who = me) => who.post(`/api/customer/orders/${o.id}/cancel-request`).send({ reason: 'Ordered by mistake' }).expect(status);
  const answer = (o, body, status = 200) => admin.post(`/api/admin/orders/${o.id}/cancel-request`).send(body).expect(status);

  it('is only for orders the store has accepted, once', async () => {
    const o = await place();
    assert.deepEqual([o.canCancel, o.canRequestCancel], [true, false]);
    await ask(o, 409);
    await admin.post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await ask(o, 404, other);
    const r = (await ask(o)).body;
    assert.deepEqual([r.status, r.cancelRequest.status, r.canRequestCancel], ['Accepted', 'pending', false]);
    await ask(o, 409);
  });

  it('approving cancels the order and gives the stock back', async () => {
    await admin.patch('/api/admin/products/p-1/stock').send({ stock: 5 }).expect(200);
    const o = await place();
    await answer(o, { approve: true }, 409);
    await admin.post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await ask(o);
    const r = (await answer(o, { approve: true })).body;
    assert.deepEqual([r.status, r.cancelRequest.status, r.history.at(-1).note], ['Cancelled', 'approved', 'Ordered by mistake']);
    assert.equal((await Product.findById('p-1')).stock, 5);
    await answer(o, { approve: true }, 409);
  });

  it('declining lets the order go on, and pickup answers an open request', async () => {
    const o = await place();
    await admin.post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await ask(o);
    const r = (await answer(o, { approve: false, note: 'Already packed' })).body;
    assert.deepEqual([r.status, r.cancelRequest.status, r.cancelRequest.note], ['Accepted', 'declined', 'Already packed']);

    const o2 = await place();
    await force(o2.id, { status: 'Preparing', deliveryPersonId: 'd-1' });
    await ask(o2);
    const picked = (await admin.patch(`/api/admin/orders/${o2.id}/status`).send({ status: 'Picked Up' }).expect(200)).body;
    assert.equal(picked.cancelRequest.status, 'declined');
  });

  it('marks only paid online orders that were stopped as refunded', async () => {
    const o = await place();
    const refund = (status) => admin.post(`/api/admin/orders/${o.id}/refunded`).expect(status);
    await refund(409);
    await force(o.id, { paymentMethod: 'Online', paymentStatus: 'paid' });
    await refund(409);
    await force(o.id, { status: 'Cancelled' });
    assert.equal((await refund(200)).body.paymentStatus, 'refunded');
    await refund(409);
    await admin.post('/api/admin/orders/nope/refunded').expect(404);
  });
});
