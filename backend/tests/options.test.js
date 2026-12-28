import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';
import { __setFirebaseAuthForTests } from '../src/lib/firebase.js';

// Product photos, sizes, sponsored products, delivery included / extra, vendor commission and vendor logins.
before(start);
after(stop);
beforeEach(reset);

const admin = () => as('admin');
const vendor = () => as('vendor', 'v-1');
const address = { label: 'Home', name: 'Rohit Sharma', phone: '9876543210', house: 'H.No. 12', area: 'Sector 62', city: 'Noida', state: 'UP', pincode: '201301' };
const order = (items) => as('customer', 'u-1').post('/api/customer/orders').send({ items, address });
const product = async (id) => (await request(app).get(`/api/customer/products/${id}`).expect(200)).body;
const edit = (id, body) => admin().put(`/api/admin/products/${id}`).send(body);

describe('product photos', () => {
  it('keeps the main photo and the photo list in step', async () => {
    let p = (await edit('p-1', { images: ['/a.jpg', '/b.jpg', '/c.jpg'] }).expect(200)).body;
    assert.equal(p.image, '/a.jpg');
    p = (await edit('p-1', { image: '/new.jpg' }).expect(200)).body; // an older app sends only the main photo
    assert.deepEqual(p.images, ['/new.jpg', '/b.jpg', '/c.jpg']);
    p = (await edit('p-1', { image: '/new.jpg', price: 21 }).expect(200)).body;
    assert.deepEqual(p.images, ['/new.jpg', '/b.jpg', '/c.jpg']);
    p = (await edit('p-1', { images: [] }).expect(200)).body;
    assert.equal(p.image, '');
    await edit('p-1', { images: Array(7).fill('/x.jpg') }).expect(400);

    const v = (await vendor().post('/api/vendor/products').send({ name: 'Paneer Roll', categoryId: 'cat-4', price: 60, image: '/only.jpg' }).expect(201)).body;
    assert.deepEqual(v.images, ['/only.jpg']);
  });
});

describe('product sizes', () => {
  const sizes = [{ name: 'S' }, { name: 'L', price: 70 }, { name: 'XXL', price: 90, available: false }];

  it('needs a size, charges its price and shows it in the order', async () => {
    await edit('p-1', { price: 50, sizes }).expect(200);
    assert.match((await order([{ productId: 'p-1', qty: 1 }]).expect(409)).body.error.message, /Choose a size/);
    assert.match((await order([{ productId: 'p-1', qty: 1, size: 'XXL' }]).expect(409)).body.error.message, /out of stock/);
    await order([{ productId: 'p-1', qty: 1, size: 'M' }]).expect(409);

    const o = (await order([{ productId: 'p-1', qty: 2, size: 'S' }, { productId: 'p-1', qty: 1, size: 'L' }]).expect(201)).body;
    assert.deepEqual(o.items.map((i) => [i.name, i.size, i.price, i.qty]), [['Masala Chai (S)', 'S', 50, 2], ['Masala Chai (L)', 'L', 70, 1]]);
    assert.equal(o.subtotal, 170);
  });

  it('refuses the same size twice; vendors can set sizes; clearing them works', async () => {
    await edit('p-1', { sizes: [{ name: 'S' }, { name: 's' }] }).expect(400);
    const p = (await vendor().put('/api/vendor/products/p-10').send({ sizes: [{ name: '1' }, { name: '2', price: 45 }] }).expect(200)).body;
    assert.deepEqual(p.sizes.map((s) => s.name), ['1', '2']);
    assert.deepEqual((await vendor().put('/api/vendor/products/p-10').send({ sizes: [] }).expect(200)).body.sizes, []);
  });
});

describe('sponsored products', () => {
  it('come first in the catalogue and only an admin can set them', async () => {
    await edit('p-14', { sponsored: true }).expect(200); // out of stock and still first
    const list = (await request(app).get('/api/customer/products').expect(200)).body;
    assert.equal(list[0].id, 'p-14');
    assert.equal(list[0].sponsored, true);
    await vendor().put('/api/vendor/products/p-10').send({ sponsored: true, deliveryIncluded: true, price: 30 }).expect(200);
    const p = await product('p-10');
    assert.equal(p.sponsored, false);
    assert.equal(p.deliveryIncluded, false);
  });
});

describe('delivery charge: extra or included', () => {
  it('is not added when the store prices include delivery', async () => {
    assert.equal((await order([{ productId: 'p-1', qty: 3 }]).expect(201)).body.deliveryCharge, 10);
    await admin().put('/api/admin/settings').send({ deliveryChargeMode: 'included' }).expect(200);
    const store = (await request(app).get('/api/customer/store').expect(200)).body;
    assert.equal(store.deliveryChargeMode, 'included');
    assert.equal(store.deliveryCharge, 0);
    assert.equal((await order([{ productId: 'p-1', qty: 3 }]).expect(201)).body.deliveryCharge, 0);
    await admin().put('/api/admin/settings').send({ deliveryChargeMode: 'free' }).expect(400);
  });

  it('is not added when every product in the cart includes delivery', async () => {
    await edit('p-1', { deliveryIncluded: true }).expect(200);
    assert.equal((await order([{ productId: 'p-1', qty: 3 }]).expect(201)).body.deliveryCharge, 0);
    assert.equal((await order([{ productId: 'p-1', qty: 2 }, { productId: 'p-2', qty: 1 }]).expect(201)).body.deliveryCharge, 10);
  });
});

describe('vendor commission', () => {
  const deliver = async (id) => {
    await admin().post(`/api/admin/orders/${id}/accept`).send({}).expect(200);
    await admin().patch(`/api/admin/orders/${id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    for (const status of ['Preparing', 'Picked Up', 'Out for Delivery', 'Delivered']) await admin().patch(`/api/admin/orders/${id}/status`).send({ status }).expect(200);
  };
  const row = async () => (await admin().get('/api/admin/vendors').expect(200)).body.items.find((v) => v.id === 'v-1');

  it('uses the store rate, then the vendor rate, and keeps the rate of old orders', async () => {
    const start = (await row()).earnings;
    await admin().put('/api/admin/settings').send({ commissionPercent: 10 }).expect(200);
    const o = (await order([{ productId: 'p-10', qty: 4 }, { productId: 'p-1', qty: 1 }]).expect(201)).body; // 4 × ₹25 from the vendor
    assert.ok(!('commission' in o.items[0]), 'customers must not see the commission');
    assert.ok(!JSON.stringify((await as('customer', 'u-1').get('/api/customer/orders').expect(200)).body).includes('commission'));

    assert.deepEqual((await row()).earnings, start, 'counted only once delivered');
    await admin().put('/api/admin/vendors/v-1').send({ commissionPercent: 20 }).expect(200);
    await deliver(o.id);
    let v = await row();
    assert.equal(v.commissionRate, 20);
    assert.equal(v.earnings.sales - start.sales, 100);
    assert.equal(v.earnings.commission - start.commission, 10); // rate at order time
    assert.equal(v.earnings.payable, v.earnings.sales - v.earnings.commission);

    const mine = (await vendor().get(`/api/vendor/orders/${o.id}`).expect(200)).body;
    assert.deepEqual([mine.amount, mine.commission, mine.payable], [100, 10, 90]);
    const s = (await vendor().get('/api/vendor/summary').expect(200)).body.earnings;
    assert.deepEqual(s, { ...v.earnings, commissionPercent: 20 });

    // A 0% vendor stays at 0 (not the default); null goes back to the default.
    await admin().put('/api/admin/vendors/v-1').send({ commissionPercent: 0 }).expect(200);
    assert.equal((await row()).commissionRate, 0);
    await admin().put('/api/admin/vendors/v-1').send({ commissionPercent: null }).expect(200);
    v = await row();
    assert.equal(v.commissionRate, 10);

    await vendor().put('/api/vendor/me').send({ commissionPercent: 0, area: 'X' }).expect(200);
    assert.equal((await vendor().get('/api/vendor/me').expect(200)).body.commissionPercent, 10); // vendors can't change it
    await admin().put('/api/admin/settings').send({ commissionPercent: 101 }).expect(400);
  });

  it('delivery staff do not see the commission', async () => {
    await admin().put('/api/admin/settings').send({ commissionPercent: 10 }).expect(200);
    const o = (await order([{ productId: 'p-10', qty: 4 }]).expect(201)).body;
    await admin().post(`/api/admin/orders/${o.id}/accept`).send({}).expect(200);
    await admin().patch(`/api/admin/orders/${o.id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    const r = await as('delivery', 'd-1').get(`/api/delivery/orders/${o.id}`).expect(200);
    assert.ok(!JSON.stringify(r.body).includes('commission'));
  });
});

describe('vendor login', () => {
  const users = new Map([['taken@example.com', { uid: 'someone-else' }]]);
  const fake = {
    getUserByEmail: async (e) => users.get(e) || Promise.reject(new Error('not found')),
    createUser: async (u) => (users.set(u.email, { uid: `fb-${u.email}`, password: u.password }), users.get(u.email)),
    updateUser: async (uid, c) => Object.assign([...users.values()].find((u) => u.uid === uid), c),
    setCustomUserClaims: async () => {},
    generatePasswordResetLink: async (e) => `https://reset/${e}`,
  };
  before(() => __setFirebaseAuthForTests(fake));
  after(() => __setFirebaseAuthForTests(null));
  const add = async (email) => (await admin().post('/api/admin/vendors').send({ name: 'Asha K', shopName: 'Asha Foods', phone: '9811111119', email }).expect(201)).body;

  it('is created with a password, or with a setup link', async () => {
    const v = await add('asha@example.com');
    const url = `/api/admin/vendors/${v.id}/create-login`;
    await admin().post(url).send({ password: 'short' }).expect(400);
    let r = (await admin().post(url).send({ password: 'test-pass-1' }).expect(200)).body;
    assert.equal(r.passwordSetupLink, null);
    assert.equal(r.vendor.loginCreated, true);
    assert.equal(users.get('asha@example.com').password, 'test-pass-1');
    assert.ok(!JSON.stringify(r).includes('test-pass-1'));
    r = (await admin().post(url).expect(200)).body;
    assert.match(r.passwordSetupLink, /^https/);
  });

  it("never changes the password of someone else's login", async () => {
    const v = await add('taken@example.com');
    await admin().post(`/api/admin/vendors/${v.id}/create-login`).send({ password: 'test-pass-1' }).expect(409);
    assert.equal(users.get('taken@example.com').password, undefined);
  });
});
