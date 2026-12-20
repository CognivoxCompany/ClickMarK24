import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { as, reset, start, stop } from './helpers.js';
import { buildOrder } from '../src/services/orders.js';

before(start);
after(stop);
beforeEach(reset);

// The admin enters a phone order for customer u-1 (Masala Chai x2 + Samosa x1).
const placeOrder = async (body = {}) => {
  const res = await as('admin')
    .post('/api/admin/orders')
    .send({
      customerId: 'u-1',
      customerName: 'Rohit Sharma',
      phone: '+91 98765 43210',
      address: { label: 'Home', house: 'House 12', area: 'Sector 62', city: 'Noida', pincode: '201300' },
      items: [{ productId: 'p-1', qty: 2 }, { productId: 'p-9', qty: 1 }],
      notes: 'Less sugar',
      ...body,
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};

const setStatus = (id, status, role = 'admin', userId) =>
  as(role, userId).patch(`/api/${role === 'admin' ? 'admin' : 'delivery'}/orders/${id}/status`).send({ status });

describe('placing an order', () => {
  it('prices from the database and numbers orders after the demo data', async () => {
    const o = await placeOrder({ items: [{ productId: 'p-1', qty: 2, price: 1 }, { productId: 'p-9', qty: 1 }] });
    assert.match(o.id, /^CM\d+$/);
    assert.equal(Number(o.id.slice(2)), 24049);
    assert.equal(o.subtotal, 70); // 2 x 20 + 30, the "price: 1" from the app is ignored
    assert.equal(o.deliveryCharge, 10); // demo settings: ₹10 below ₹100
    assert.equal(o.total, 80);
    assert.equal(o.status, 'Placed');
    assert.equal(o.paymentMethod, 'COD');
    assert.equal(o.history[0].by, 'Admin (phone order)');
    assert.equal(o.phone, '9876543210');
    assert.equal(o.address.line, 'House 12, Sector 62'); // built from house + area
  });

  it('refuses out-of-stock items (409)', async () => {
    const res = await as('admin')
      .post('/api/admin/orders')
      .send({ customerName: 'Walk-in', phone: '9000000123', address: { line: 'Counter' }, items: [{ productId: 'p-11', qty: 1 }] });
    assert.equal(res.status, 409);
  });

  it('refuses app orders while the store is closed, and below the minimum order', async () => {
    const order = (items) =>
      buildOrder({ items, customer: { id: 'u-1', name: 'Rohit', phone: '9876543210' }, address: { line: 'House 12' }, createdBy: { label: 'Customer' } });
    await assert.rejects(order([{ productId: 'p-12', qty: 1 }]), (e) => e.status === 400); // ₹15 < ₹50 minimum
    await as('admin').put('/api/admin/settings').send({ isOpen: false }).expect(200);
    await assert.rejects(order([{ productId: 'p-1', qty: 3 }]), (e) => e.status === 409);
  });

  it('delivers only within the delivery radius of the shop (when the shop location is set)', async () => {
    const order = (address) =>
      buildOrder({ items: [{ productId: 'p-1', qty: 3 }], customer: { id: 'u-1', name: 'Rohit', phone: '9876543210' }, address, createdBy: { label: 'Customer' } });
    // Sector 62 Noida, about 1.3 km apart; Connaught Place Delhi is about 19 km away.
    const near = { line: 'House 12', lat: 28.6208, lng: 77.3639 };
    const far = { line: 'Connaught Place', lat: 28.6315, lng: 77.2167 };

    await as('admin').put('/api/admin/settings').send({ deliveryRadiusKm: 5 }).expect(200);
    await order(far); // radius set but no shop location yet: no limit

    const s = await as('admin').put('/api/admin/settings').send({ storeLat: 28.6273, storeLng: 77.3725 }).expect(200);
    assert.equal(s.body.deliveryRadiusKm, 5);
    await order(near);
    await assert.rejects(order(far), (e) => e.status === 400 && /within 5 km/.test(e.message) && e.details.distanceKm > 15);
    await assert.rejects(order({ line: 'House 12' }), (e) => e.status === 400 && /current location/.test(e.message)); // no GPS

    // Admin phone orders are not limited.
    await placeOrder({ address: { line: 'Connaught Place', lat: 28.6315, lng: 77.2167 } });
    // 0 km = no limit.
    await as('admin').put('/api/admin/settings').send({ deliveryRadiusKm: 0 }).expect(200);
    await order(far);
    await as('admin').put('/api/admin/settings').send({ storeLat: 100 }).expect(400);
  });

  it('validates input (400 with field details)', async () => {
    const res = await as('admin').post('/api/admin/orders').send({ items: [] });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.length > 0);
  });
});

describe('status transitions', () => {
  it('walks the full flow: admin → delivery person → Delivered', async () => {
    const { id } = await placeOrder();
    assert.equal((await as('admin').post(`/api/admin/orders/${id}/accept`).send({})).body.status, 'Accepted');
    assert.equal((await setStatus(id, 'Preparing')).body.status, 'Preparing');

    // Picked Up needs a delivery person first.
    assert.equal((await setStatus(id, 'Picked Up', 'delivery', 'd-1')).status, 404); // not assigned to d-1 yet
    await as('admin').patch(`/api/admin/orders/${id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);

    // Another delivery person can't touch it.
    assert.equal((await setStatus(id, 'Picked Up', 'delivery', 'd-2')).status, 404);

    for (const s of ['Picked Up', 'Out for Delivery', 'Delivered']) {
      const res = await setStatus(id, s, 'delivery', 'd-1');
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.equal(res.body.status, s);
    }
    const final = (await as('admin').get(`/api/admin/orders/${id}`)).body.order;
    assert.deepEqual(final.history.map((h) => h.status), ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered']);
    assert.equal(final.history.at(-1).by, 'Rakesh Kumar');
  });

  it('rejects skipping steps (409)', async () => {
    const { id } = await placeOrder();
    const res = await setStatus(id, 'Delivered');
    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /Placed.*Delivered/);
  });

  it('rejects "Picked Up" with no delivery person (409)', async () => {
    const { id } = await placeOrder();
    await setStatus(id, 'Accepted').expect(200);
    await setStatus(id, 'Preparing').expect(200);
    assert.equal((await setStatus(id, 'Picked Up')).status, 409);
  });

  it('does not let delivery staff accept orders (400)', async () => {
    const { id } = await placeOrder();
    await as('admin').patch(`/api/admin/orders/${id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    assert.equal((await setStatus(id, 'Accepted', 'delivery', 'd-1')).status, 400);
  });

  it('closes rejected orders for good', async () => {
    const { id } = await placeOrder();
    const rej = await as('admin').post(`/api/admin/orders/${id}/reject`).send({ note: 'Outside delivery area' });
    assert.equal(rej.body.status, 'Rejected');
    assert.equal(rej.body.history.at(-1).note, 'Outside delivery area');
    assert.equal((await setStatus(id, 'Accepted')).status, 409);
    assert.equal((await as('admin').patch(`/api/admin/orders/${id}/assign`).send({ deliveryPersonId: 'd-1' })).status, 409);
  });

  it('cannot cancel after pickup (409)', async () => {
    // CM24046 in the demo data is "Out for Delivery"
    const list = (await as('admin').get('/api/admin/orders?status=Out%20for%20Delivery')).body;
    assert.ok(list.total > 0);
    assert.equal((await setStatus(list.items[0].id, 'Cancelled')).status, 409);
  });

  it('refuses inactive delivery staff (409)', async () => {
    const { id } = await placeOrder();
    // d-3 is inactive in the demo data
    assert.equal((await as('admin').patch(`/api/admin/orders/${id}/assign`).send({ deliveryPersonId: 'd-3' })).status, 409);
  });
});

describe('orders list', () => {
  it('filters by status, searches, and returns tab counts', async () => {
    const all = (await as('admin').get('/api/admin/orders?limit=1000')).body;
    assert.ok(all.total > 100);
    const placed = (await as('admin').get('/api/admin/orders?status=Placed')).body;
    assert.ok(placed.items.every((o) => o.status === 'Placed'));
    assert.equal(placed.counts.Placed, placed.total);
    const search = (await as('admin').get('/api/admin/orders?q=CM24048')).body;
    assert.equal(search.items[0].id, 'CM24048');
    const today = (await as('admin').get('/api/admin/orders?date=today')).body;
    assert.ok(today.total < all.total);
    assert.ok(today.items.every((o) => Date.now() - new Date(o.createdAt) < 24 * 3600 * 1000));
  });

  it('shows a delivery person only their own orders', async () => {
    const mine = (await as('delivery', 'd-2').get('/api/delivery/orders')).body;
    assert.ok(mine.length > 0);
    assert.ok(mine.every((o) => o.deliveryPersonId === 'd-2'));
  });
});
