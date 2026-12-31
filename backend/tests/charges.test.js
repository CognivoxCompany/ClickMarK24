import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';
import { storeClock } from '../src/lib/charges.js';
import { gateway } from '../src/lib/razorpay.js';

gateway.createOrder = async ({ amount }) => ({ id: `order_${Math.random()}`, amount });

before(start);
after(stop);
beforeEach(reset);

const save = (body, status = 200) => as('admin').put('/api/admin/settings').send(body).expect(status);
const shop = { storeLat: 28.6273, storeLng: 77.3725, freeDeliveryAbove: 0, minOrderValue: 0 };
// About 1.1 km and 15 km from the shop.
const near = { house: 'House 12', name: 'Rohit', phone: '9876543210', lat: 28.6208, lng: 77.3639 };
const far = { ...near, lat: 28.6315, lng: 77.2167 };
const noGps = { house: 'House 12', name: 'Rohit', phone: '9876543210' };
const order = (address, path = '') => as('customer', 'u-1').post(`/api/customer/orders${path}`).send({ items: [{ productId: 'p-1', qty: 3 }], address }); // ₹60

const slabs = [
  { upToKm: 50, amount: 100, cod: true, online: true },
  { upToKm: 10, amount: 40, cod: true, online: false },
];

describe('distance settings', () => {
  it('charges by distance and payment method, and saves rows nearest first', async () => {
    const s = (await save({ ...shop, deliveryChargeSlabs: slabs })).body;
    assert.deepEqual(s.deliveryChargeSlabs.map((r) => r.upToKm), [10, 50]);
    assert.equal(s.onlinePaymentsReady, true);

    const o = (await order(near).expect(201)).body;
    assert.equal(o.deliveryCharge, 40);
    assert.equal(o.total, 100);
    assert.ok(o.distanceKm > 0.5 && o.distanceKm < 2);
    assert.equal((await order(far).expect(201)).body.deliveryCharge, 100);
    assert.equal((await order(noGps).expect(201)).body.deliveryCharge, 40); // unknown distance: nearest row
    assert.equal((await order(near, '/online').expect(201)).body.total, 160); // the 10 km row is COD only
    await save({ deliveryChargeSlabs: [slabs[1]] });
    assert.equal((await order(far).expect(201)).body.deliveryCharge, 40); // past the last row: the last row

    await save({ isDeliveryChargeEnabled: false });
    assert.equal((await order(far).expect(201)).body.deliveryCharge, 0);
    assert.equal((await request(app).get('/api/customer/store')).body.deliveryCharge, 0);
  });

  it('keeps free delivery and "included in prices" on top of the rows', async () => {
    await save({ ...shop, deliveryChargeSlabs: slabs, freeDeliveryAbove: 60 });
    assert.equal((await order(far).expect(201)).body.deliveryCharge, 0);
    await save({ freeDeliveryAbove: 0, deliveryChargeMode: 'included' });
    assert.equal((await order(far).expect(201)).body.deliveryCharge, 0);
    assert.deepEqual((await request(app).get('/api/customer/store')).body.deliveryChargeSlabs, []);
  });

  it('checks the minimum order and last order time for the distance', async () => {
    await save({ ...shop, minOrderSlabs: [{ upToKm: 5, minOrder: 50 }, { upToKm: 50, minOrder: 300 }] });
    await order(near).expect(201);
    const res = await order(far).expect(400);
    assert.match(res.body.error.message, /₹300 for your distance/);

    // "now" is always past 00:00 except in the first minute of the day, and never past 23:59.
    await save({ minOrderSlabs: [{ upToKm: 5, minOrder: 0, cutoffTime: '23:59' }] });
    await order(near).expect(201);
    if (storeClock() > '00:00') {
      await save({ minOrderSlabs: [{ upToKm: 5, minOrder: 0, cutoffTime: '00:00' }] });
      assert.match((await order(near).expect(409)).body.error.message, /only until 12:00 AM/);
    }
  });

  it('adds extra charges to COD, online and phone orders', async () => {
    const surcharges = [{ name: 'Rain charge', amount: 15 }, { name: 'COD fee', amount: 5, online: false }];
    await save({ ...shop, deliveryCharge: 10, surcharges });
    const o = (await order(near).expect(201)).body;
    assert.deepEqual(o.surcharges, [{ name: 'Rain charge', amount: 15 }, { name: 'COD fee', amount: 5 }]);
    assert.equal(o.total, 60 + 10 + 20);
    assert.equal((await order(near, '/online').expect(201)).body.total, 60 + 10 + 15);
    const phone = await as('admin').post('/api/admin/orders').send({ customerName: 'Walk-in', phone: '9000000123', address: { line: 'Counter' }, items: [{ productId: 'p-1', qty: 3 }] });
    assert.equal(phone.body.total, 90);
  });

  it('refuses a payment method that is switched off', async () => {
    await save({ ...shop, enabledPaymentMethods: { cod: false, online: true } });
    assert.deepEqual((await request(app).get('/api/customer/store')).body.paymentMethods, ['Online']);
    await order(near).expect(409);
    await order(near, '/online').expect(201);
    await save({ enabledPaymentMethods: { cod: true, online: false } });
    await order(near, '/online').expect(409);
    await order(near).expect(201);
  });

  it('pays the rider by distance and hides it from the customer', async () => {
    await save({ ...shop, riderPayoutSlabs: [{ upToKm: 5, amount: 25 }, { upToKm: 50, amount: 80 }] });
    const o = (await order(far).expect(201)).body;
    assert.equal(o.riderPayout, undefined);
    const list = (await as('customer', 'u-1').get('/api/customer/orders')).body.orders;
    assert.ok(list.every((x) => x.riderPayout === undefined));

    const admin = (method, path, body) => as('admin')[method](`/api/admin/orders/${o.id}${path}`).send(body);
    assert.equal((await as('admin').get(`/api/admin/orders/${o.id}`)).body.order.riderPayout, 80);
    const rider = as('delivery', 'd-1');
    const before = (await rider.get('/api/delivery/summary')).body;
    await admin('post', '/accept', {}).expect(200);
    await admin('patch', '/assign', { deliveryPersonId: 'd-1' }).expect(200);
    await admin('patch', '/status', { status: 'Preparing' }).expect(200);
    for (const status of ['Picked Up', 'Out for Delivery', 'Delivered']) await rider.patch(`/api/delivery/orders/${o.id}/status`).send({ status }).expect(200);
    const after = (await rider.get('/api/delivery/summary')).body;
    assert.equal(after.today.earnings - before.today.earnings, 80);
    assert.equal(after.totalEarnings - before.totalEarnings, 80);
  });

  it('validates rows', async () => {
    await save({ deliveryChargeSlabs: [{ upToKm: 0, amount: 10 }] }, 400);
    await save({ minOrderSlabs: [{ upToKm: 5, minOrder: 10, cutoffTime: '9 PM' }] }, 400);
    await save({ surcharges: [{ name: ' ', amount: 10 }] }, 400);
  });
});
