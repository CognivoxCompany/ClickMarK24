import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { as, reset, start, stop } from './helpers.js';
import { __setPushSenderForTests } from '../src/lib/push.js';
import { Notification } from '../src/models/Notification.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { SupportMessage } from '../src/models/SupportMessage.js';
import { User } from '../src/models/User.js';

// What the admin's pages do reaches delivery staff and vendors: notices, chat, stock, reviews.
// Demo data: v-1 sells p-10 and p-12; v-2 is pending; p-1 is Click Mart 24's own.
before(start);
after(stop);
beforeEach(async () => {
  await reset();
  await admin.put('/api/admin/settings').send({ minOrderValue: 0, deliveryCharge: 0, isOpen: true, commissionPercent: 10 }).expect(200);
});

const admin = as('admin');
const me = as('customer', 'u-1');
const rider = as('delivery', 'd-1');
const rider2 = as('delivery', 'd-2');
const vendor = as('vendor', 'v-1');
const address = { house: 'House 12', name: 'Rohit', phone: '9876543210' };
const place = async (items = [{ productId: 'p-10', qty: 2 }, { productId: 'p-1', qty: 1 }]) => (await me.post('/api/customer/orders').send({ address, items }).expect(201)).body;
const titles = async (who, role) => (await who.get(`/api/${role}/notifications`).expect(200)).body.map((n) => n.title);
const clear = () => Notification.deleteMany({});
const assign = (o, deliveryPersonId) => admin.patch(`/api/admin/orders/${o.id}/assign`).send({ deliveryPersonId }).expect(200);
const status = (o, s, who = admin, role = 'admin') => who.patch(`/api/${role}/orders/${o.id}/status`).send({ status: s }).expect(200);

describe('announcements by audience', () => {
  const send = (audience) => admin.post('/api/admin/notifications').send({ title: `To ${audience}`, message: 'Hello', ...(audience ? { audience } : {}) }).expect(201);

  it('reach only the people they are for', async () => {
    await send('customers');
    await send('delivery');
    await send('vendors');
    await send('everyone');
    assert.deepEqual((await titles(me, 'customer')).sort(), ['To customers', 'To everyone']);
    assert.deepEqual((await titles(rider, 'delivery')).sort(), ['To delivery', 'To everyone']);
    assert.deepEqual((await titles(vendor, 'vendor')).sort(), ['To everyone', 'To vendors']);
    await admin.post('/api/admin/notifications').send({ title: 'Hello', message: 'Hello', audience: 'nobody' }).expect(400);
  });

  it('keeps announcements from before audiences for customers only', async () => {
    await Notification.collection.insertOne({ _id: 'n-old', title: 'Old', message: 'Old', type: 'info', expiresAt: null, createdAt: new Date() });
    assert.deepEqual(await titles(me, 'customer'), ['Old']);
    assert.deepEqual(await titles(rider, 'delivery'), []);
  });

  it('pushes to the phones of that audience', async () => {
    const sent = [];
    __setPushSenderForTests(async (m) => (sent.push(...m.tokens), { responses: m.tokens.map(() => ({ success: true })) }));
    try {
      await me.put('/api/customer/push-token').send({ token: `customer-${'x'.repeat(20)}` }).expect(204);
      await vendor.put('/api/vendor/push-token').send({ token: `vendor-${'x'.repeat(20)}` }).expect(204);
      await send('vendors');
      for (let i = 0; i < 50 && !sent.length; i += 1) await new Promise((r) => setTimeout(r, 10));
      assert.deepEqual(sent.map((t) => t.split('-')[0]), ['vendor']);
    } finally {
      __setPushSenderForTests(null);
    }
  });
});

describe('order notices', () => {
  it('tell the vendor about a new, a cancelled and a delivered order, with their own items only', async () => {
    const o = await place();
    const [n] = (await vendor.get('/api/vendor/notifications').expect(200)).body;
    assert.deepEqual([n.title, n.orderId, n.type, n.read], [`New order #${o.id}`, o.id, 'order', false]);
    assert.match(n.message, /2 × Kachori · ₹50/);
    assert.ok(!('userId' in n));
    assert.deepEqual((await vendor.get('/api/vendor/notifications/unread')).body.latest.title, n.title);
    await vendor.post('/api/vendor/notifications/read').expect(204);
    assert.deepEqual((await vendor.get('/api/vendor/notifications/unread')).body, { unread: 0, latest: null });
    // Not in the admin's list, and the admin routes can't touch it.
    assert.deepEqual((await admin.get('/api/admin/notifications')).body, []);
    await admin.delete(`/api/admin/notifications/${n.id}`).expect(404);

    await status(o, 'Rejected');
    assert.equal((await titles(vendor, 'vendor'))[0], `Order #${o.id} cancelled`);

    const o2 = await place();
    await status(o2, 'Accepted');
    await status(o2, 'Preparing');
    await assign(o2, 'd-1');
    for (const s of ['Picked Up', 'Out for Delivery', 'Delivered']) await status(o2, s, rider, 'delivery');
    const last = (await vendor.get('/api/vendor/notifications')).body[0];
    assert.deepEqual([last.title, last.message], [`Order #${o2.id} delivered`, 'You earn ₹45.']);
  });

  it('say nothing to vendors about orders without their products', async () => {
    await place([{ productId: 'p-1', qty: 1 }]);
    assert.deepEqual(await titles(vendor, 'vendor'), []);
  });

  it('tell riders what is given to them, taken back and cancelled', async () => {
    const o = await place();
    await status(o, 'Accepted');
    await assign(o, 'd-1');
    await assign(o, 'd-1'); // no change, no second notice
    assert.deepEqual(await titles(rider, 'delivery'), [`New order #${o.id}`]);
    await assign(o, 'd-2');
    assert.equal((await titles(rider, 'delivery'))[0], `Order #${o.id} taken back`);
    await status(o, 'Cancelled');
    assert.deepEqual(await titles(rider2, 'delivery'), [`Order #${o.id} cancelled`, `New order #${o.id}`]);
  });

  it('tell rider and vendor when the customer asks to cancel, and the answer', async () => {
    const o = await place();
    await status(o, 'Accepted');
    await assign(o, 'd-1');
    await me.post(`/api/customer/orders/${o.id}/cancel-request`).send({ reason: 'Mistake' }).expect(200);
    const wait = `Wait: order #${o.id} may be cancelled`;
    assert.equal((await titles(rider, 'delivery'))[0], wait);
    assert.equal((await titles(vendor, 'vendor'))[0], wait);
    assert.deepEqual((await vendor.get(`/api/vendor/orders/${o.id}`)).body.cancelRequest, { status: 'pending', reason: 'Mistake' });
    assert.equal((await rider.get(`/api/delivery/orders/${o.id}`)).body.order.cancelRequest.status, 'pending');
    await admin.post(`/api/admin/orders/${o.id}/cancel-request`).send({ approve: false }).expect(200);
    assert.equal((await titles(rider, 'delivery'))[0], `Order #${o.id} goes on`);
    assert.equal((await titles(vendor, 'vendor'))[0], `Order #${o.id} goes on`);
  });
});

describe('rider and vendor of one order', () => {
  it('see each other while the order is open', async () => {
    const o = await place();
    assert.equal((await vendor.get(`/api/vendor/orders/${o.id}`)).body.rider, null);
    await assign(o, 'd-1');
    const d1 = await User.findById('d-1');
    const v1 = await User.findById('v-1');
    assert.deepEqual((await vendor.get(`/api/vendor/orders/${o.id}`)).body.rider, { name: d1.name, phone: d1.phone });
    assert.deepEqual((await vendor.get('/api/vendor/orders?scope=active')).body.items.find((x) => x.id === o.id).rider, { name: d1.name, phone: d1.phone });
    const r = (await rider.get(`/api/delivery/orders/${o.id}`).expect(200)).body;
    assert.deepEqual(r.vendors, [{ id: 'v-1', shopName: v1.shopName, phone: v1.phone, area: v1.area }]);
    assert.deepEqual(r.items.map((i) => i.vendor?.id || null), ['v-1', null]);
    await Order.updateOne({ _id: o.id }, { $set: { status: 'Delivered' } });
    assert.equal((await vendor.get(`/api/vendor/orders/${o.id}`)).body.rider, null);
  });
});

describe('support chat for staff', () => {
  it('works for riders and vendors, also one waiting for approval, and the admin sees who it is', async () => {
    await rider.post('/api/delivery/support').send({ text: 'Bike broke down' }).expect(201);
    await vendor.post('/api/vendor/support').send({ text: 'Payout?' }).expect(201);
    await as('vendor', 'v-2').post('/api/vendor/support').send({ text: 'When am I approved?' }).expect(201);
    const chats = (await admin.get('/api/admin/support').expect(200)).body;
    assert.deepEqual(chats.map((c) => [c.customer.id, c.customer.role, c.unread]).sort(), [['d-1', 'delivery', 1], ['v-1', 'vendor', 1], ['v-2', 'vendor', 1]]);
    await admin.post('/api/admin/support/d-1').send({ text: 'Sending help' }).expect(201);
    assert.deepEqual((await rider.get('/api/delivery/support/unread')).body, { unread: 1 });
    assert.deepEqual((await rider.get('/api/delivery/support')).body.map((m) => [m.from, m.text]), [['customer', 'Bike broke down'], ['admin', 'Sending help']]);
    assert.equal((await rider2.get('/api/delivery/support')).body.length, 0);
    await admin.post('/api/admin/support/adm-1').send({ text: 'Me' }).expect(404);
  });

  it('is removed with the delivery person', async () => {
    const s = (await admin.post('/api/admin/delivery-staff').send({ name: 'New Rider', phone: '9000000001', email: 'new@rider.test' }).expect(201)).body;
    await as('delivery', s.id).post('/api/delivery/support').send({ text: 'Hi' }).expect(201);
    await admin.delete(`/api/admin/delivery-staff/${s.id}`).expect(204);
    assert.equal(await SupportMessage.countDocuments({ customerId: s.id }), 0);
  });
});

describe('vendor stock', () => {
  const stock = (n, s = 200, id = 'p-10') => vendor.patch(`/api/vendor/products/${id}/stock`).send({ stock: n }).expect(s);

  it('is the same count as on the Inventory page, and customers order against it', async () => {
    assert.deepEqual([(await stock(0)).body.available, (await stock(5)).body.available], [false, true]);
    assert.equal((await admin.get('/api/admin/products/p-10')).body.stock, 5);
    await me.post('/api/customer/orders').send({ address, items: [{ productId: 'p-10', qty: 6 }] }).expect(409);
    await place([{ productId: 'p-10', qty: 1 }]);
    assert.equal((await vendor.get('/api/vendor/products/p-10')).body.stock, 4);
    await stock(-1, 400);
    await stock(3, 404, 'p-1');
    assert.equal((await stock(null)).body.stock, null);
  });

  it('can be set in the product form; old app versions that send no count keep it', async () => {
    const put = async (body) => (await vendor.put('/api/vendor/products/p-10').send(body).expect(200)).body;
    assert.deepEqual((({ stock: s, available }) => [s, available])(await put({ stock: 0, available: true })), [0, false]);
    assert.deepEqual((({ stock: s, available }) => [s, available])(await put({ stock: 7, available: true })), [7, true]);
    assert.equal((await put({ price: 26 })).stock, 7);
    const p = (await vendor.post('/api/vendor/products').send({ name: 'Mathri', categoryId: 'cat-4', price: 20, stock: 9 }).expect(201)).body;
    assert.equal(p.stock, 9);
  });

  it('warns once when an order makes it low, and when it is sold out', async () => {
    await stock(5);
    await place([{ productId: 'p-10', qty: 1 }]); // 4
    await place([{ productId: 'p-10', qty: 1 }]); // 3: low
    await place([{ productId: 'p-10', qty: 1 }]); // 2: still low
    await place([{ productId: 'p-10', qty: 2 }]); // 0
    const about = (await vendor.get('/api/vendor/notifications')).body.filter((n) => n.type === 'product');
    assert.deepEqual(about.map((n) => n.title), ['Out of stock', 'Low stock']);
    assert.equal(about[0].productId, 'p-10');
  });
});

describe('vendor reviews and products', () => {
  it('shows visible reviews of own products and tells the vendor about a new one', async () => {
    const o = await place();
    await Order.updateOne({ _id: o.id }, { $set: { status: 'Delivered' } });
    await clear();
    const rate = (productId, rating, text = '') => me.post('/api/customer/reviews').send({ orderId: o.id, productId, rating, text }).expect(201);
    await rate('p-10', 4, 'Crisp');
    await rate('p-10', 5, 'Very crisp'); // changed: no second notice
    await rate('p-1', 1);
    assert.deepEqual(await titles(vendor, 'vendor'), ['4★ for Kachori']);
    const r = (await vendor.get('/api/vendor/reviews').expect(200)).body;
    assert.deepEqual([r.total, r.average, r.items[0].text], [1, 5, 'Very crisp']);
    assert.ok(!r.items[0].name.includes(' ') && !('orderId' in r.items[0]));
    const id = (await admin.get('/api/admin/reviews?q=crisp')).body.items[0].id;
    await admin.patch(`/api/admin/reviews/${id}`).send({ hidden: true }).expect(200);
    assert.equal((await vendor.get('/api/vendor/reviews')).body.total, 0);
  });

  it('tells the vendor when the admin switches a product off and on, and approves the shop', async () => {
    const active = (v) => admin.patch('/api/admin/products/p-12/status').send({ active: v }).expect(200);
    await active(false);
    await active(true);
    assert.deepEqual(await titles(vendor, 'vendor'), ['Biscuits is switched on', 'Biscuits is switched off']);
    await admin.patch('/api/admin/vendors/v-2/approval').send({ approval: 'approved' }).expect(200);
    assert.deepEqual(await titles(as('vendor', 'v-2'), 'vendor'), ['Your shop is approved']);
    assert.ok((await Product.findById('p-12')).active);
  });
});

it("shows a rider's earnings to the admin", async () => {
  await Order.updateMany({ deliveryPersonId: 'd-1' }, { $set: { riderPayout: 0 } });
  const o = await place();
  await Order.updateOne({ _id: o.id }, { $set: { status: 'Delivered', deliveryPersonId: 'd-1', riderPayout: 35 } });
  assert.equal((await admin.get('/api/admin/delivery-staff/d-1').expect(200)).body.earnings, 35);
});
