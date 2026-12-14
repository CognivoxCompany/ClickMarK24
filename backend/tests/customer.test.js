import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';

before(start);
after(stop);
beforeEach(reset);

const me = () => as('customer', 'u-1');
const home = { label: 'Home', name: 'Rohit Sharma', phone: '9876543210', house: 'H.No. 12', area: 'Sector 62', city: 'Noida', state: 'Uttar Pradesh', pincode: '201301' };

describe('customer catalog (public)', () => {
  it('shows store settings without signing in, and no private fields', async () => {
    const res = await request(app).get('/api/customer/store').expect(200);
    assert.equal(res.body.minOrderValue, 50);
    assert.equal(res.body.isOpen, true);
    assert.deepEqual(res.body.paymentMethods, ['COD', 'Online']); // Razorpay keys are set in tests/helpers.js
    assert.equal(res.body.email, undefined);
  });

  it('lists active categories with product counts', async () => {
    const res = await request(app).get('/api/customer/categories').expect(200);
    assert.ok(res.body.length > 0);
    assert.ok(res.body.every((c) => c.active && typeof c.productCount === 'number' && c.id));
  });

  it('filters, searches and hides disabled products and categories', async () => {
    const all = await request(app).get('/api/customer/products').expect(200);
    assert.ok(all.body.some((p) => p.id === 'p-11')); // out of stock still shows (greyed out in the app)
    const inStock = await request(app).get('/api/customer/products?inStock=true').expect(200);
    assert.ok(!inStock.body.some((p) => p.id === 'p-11'));
    const chai = await request(app).get('/api/customer/products?q=masala').expect(200);
    assert.ok(chai.body.some((p) => p.id === 'p-1'));
    const cheap = await request(app).get('/api/customer/products?sort=price_asc').expect(200);
    assert.ok(cheap.body[0].price <= cheap.body.at(-1).price);

    await as('admin').patch('/api/admin/products/p-1/status').send({ active: false }).expect(200);
    const p1 = await request(app).get('/api/customer/products/p-1');
    assert.equal(p1.status, 404);
  });

  it('gives product details with related items', async () => {
    const res = await request(app).get('/api/customer/products/p-1').expect(200);
    assert.equal(res.body.id, 'p-1');
    assert.ok(Array.isArray(res.body.related) && !res.body.related.some((p) => p.id === 'p-1'));
  });
});

describe('customer auth', () => {
  it('needs sign-in for profile and orders, and the customer role', async () => {
    await request(app).get('/api/customer/me').expect(401);
    await as('admin').get('/api/customer/me').expect(403);
    await as('delivery', 'd-1').get('/api/customer/orders').expect(403);
  });
});

describe('profile and addresses', () => {
  it('reads and updates the profile (phone cannot change)', async () => {
    const res = await me().put('/api/customer/me').send({ name: 'Rohit S', email: 'rohit@example.com', phone: '9999999999' }).expect(200);
    assert.equal(res.body.name, 'Rohit S');
    assert.equal(res.body.email, 'rohit@example.com');
    assert.equal(res.body.phone, '9876543210');
    await me().put('/api/customer/me').send({ name: 'R' }).expect(400);
  });

  it('adds, edits, sets default and deletes addresses with exactly one default', async () => {
    const before = (await me().get('/api/customer/addresses').expect(200)).body;
    const a = (await me().post('/api/customer/addresses').send({ ...home, isDefault: true }).expect(201)).body;
    assert.equal(a.line, 'H.No. 12, Sector 62');
    let list = (await me().get('/api/customer/addresses')).body;
    assert.equal(list.length, before.length + 1);
    assert.equal(list.filter((x) => x.isDefault).length, 1);
    assert.equal(list.find((x) => x.isDefault).id, a.id);

    const b = (await me().post('/api/customer/addresses').send({ ...home, label: 'Office', house: 'Tower B' }).expect(201)).body;
    assert.equal(b.isDefault, false);
    const edited = (await me().put(`/api/customer/addresses/${b.id}`).send({ ...home, label: 'Office', house: 'Tower C' }).expect(200)).body;
    assert.equal(edited.house, 'Tower C');

    list = (await me().patch(`/api/customer/addresses/${b.id}/default`).expect(200)).body;
    assert.deepEqual(list.filter((x) => x.isDefault).map((x) => x.id), [b.id]);

    list = (await me().delete(`/api/customer/addresses/${b.id}`).expect(200)).body;
    assert.ok(!list.some((x) => x.id === b.id));
    assert.equal(list.filter((x) => x.isDefault).length, 1); // another address took over as default

    await me().put('/api/customer/addresses/a-nope').send(home).expect(404);
    await me().post('/api/customer/addresses').send({ label: 'Home' }).expect(400);
  });
});

describe('customer orders', () => {
  const place = (body) => me().post('/api/customer/orders').send(body);

  it('places a COD order priced on the server', async () => {
    const res = await place({ items: [{ productId: 'p-1', qty: 2, price: 1 }, { productId: 'p-9', qty: 1 }], address: home, notes: 'Less sugar' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const o = res.body;
    assert.equal(o.subtotal, 70);
    assert.equal(o.deliveryCharge, 10);
    assert.equal(o.total, 80);
    assert.equal(o.status, 'Placed');
    assert.equal(o.paymentMethod, 'COD');
    assert.equal(o.customerId, 'u-1');
    assert.equal(o.canCancel, true);
    assert.equal(o.history[0].by, 'Customer');
  });

  it('gives free delivery from the store threshold and uses a saved address', async () => {
    const a = (await me().post('/api/customer/addresses').send(home).expect(201)).body;
    const res = await place({ items: [{ productId: 'p-1', qty: 5 }], addressId: a.id }).expect(201);
    assert.equal(res.body.deliveryCharge, 0);
    assert.equal(res.body.address.id, a.id);
    await place({ items: [{ productId: 'p-1', qty: 5 }], addressId: 'a-unknown' }).expect(404);
  });

  it('refuses bad carts', async () => {
    await place({ items: [], address: home }).expect(400);
    await place({ items: [{ productId: 'p-1', qty: 3 }] }).expect(400); // no address
    await place({ items: [{ productId: 'p-11', qty: 1 }], address: home }).expect(409); // out of stock
    await place({ items: [{ productId: 'p-12', qty: 1 }], address: home }).expect(400); // below ₹50 minimum
    await as('admin').put('/api/admin/settings').send({ isOpen: false }).expect(200);
    await place({ items: [{ productId: 'p-1', qty: 3 }], address: home }).expect(409); // store closed
  });

  it('lists only my orders by scope and shows details with the rider', async () => {
    const mine = (await me().get('/api/customer/orders?limit=100').expect(200)).body;
    assert.ok(mine.total > 0);
    assert.ok(mine.orders.every((o) => o.customerId === 'u-1'));

    const active = (await me().get('/api/customer/orders?scope=active&limit=100')).body.orders;
    const withRider = active.find((o) => o.deliveryPersonId);
    if (withRider) {
      const d = (await me().get(`/api/customer/orders/${withRider.id}`).expect(200)).body;
      assert.ok(d.deliveryPerson && d.deliveryPerson.name && d.deliveryPerson.phone);
      assert.equal(d.deliveryPersonId, undefined);
    }

    const other = (await as('customer', 'u-2').get('/api/customer/orders?limit=1')).body.orders[0];
    if (other) await me().get(`/api/customer/orders/${other.id}`).expect(404);
  });

  it('cancels only while Placed', async () => {
    const o = (await place({ items: [{ productId: 'p-1', qty: 3 }], address: home }).expect(201)).body;
    const c = (await me().post(`/api/customer/orders/${o.id}/cancel`).send({ reason: 'Ordered by mistake' }).expect(200)).body;
    assert.equal(c.status, 'Cancelled');
    assert.equal(c.history.at(-1).by, 'Customer');
    await me().post(`/api/customer/orders/${o.id}/cancel`).expect(409);

    const o2 = (await place({ items: [{ productId: 'p-1', qty: 3 }], address: home }).expect(201)).body;
    await as('admin').patch(`/api/admin/orders/${o2.id}/status`).send({ status: 'Accepted' }).expect(200);
    await me().post(`/api/customer/orders/${o2.id}/cancel`).expect(409);
  });
});

describe('franchise enquiry', () => {
  it('saves the enquiry, returns a reference and shows it to the admin', async () => {
    const res = await me()
      .post('/api/customer/enquiries')
      .send({ name: 'Amit Kumar', phone: '+91 98111 22233', email: 'amit@example.com', city: 'Patna', investment: '₹5–10 Lakh', message: 'Interested' })
      .expect(201);
    assert.match(res.body.referenceId, /^E-/);
    const mine = (await me().get('/api/customer/enquiries').expect(200)).body;
    assert.equal(mine[0].id, res.body.id);
    const admin = (await as('admin').get(`/api/admin/enquiries/${res.body.id}`).expect(200)).body;
    assert.equal(admin.phone, '9811122233');
    assert.match(admin.message, /Investment: ₹5–10 Lakh/);
    await me().post('/api/customer/enquiries').send({ name: 'A', phone: '12', city: '' }).expect(400);
  });
});

describe('customer app extras', () => {
  it('returns MRP and badge on products', async () => {
    const p = (await request(app).get('/api/customer/products/p-1').expect(200)).body;
    assert.equal(p.mrp, 25);
    assert.equal(p.tag, 'Bestseller');
  });

  it('keeps the GPS position of an address on the order', async () => {
    const a = (await me().post('/api/customer/addresses').send({ ...home, lat: 31.22, lng: 75.77 }).expect(201)).body;
    assert.equal(a.lat, 31.22);
    const o = (await me().post('/api/customer/orders').send({ items: [{ productId: 'p-1', qty: 3 }], addressId: a.id }).expect(201)).body;
    assert.equal(o.address.lat, 31.22);
    assert.equal(o.address.lng, 75.77);
  });

  it('dev login by phone signs in (and creates) the customer with that number', async () => {
    const byPhone = (phone) => request(app).get('/api/customer/me').set('x-dev-role', 'customer').set('x-dev-phone', phone);
    const existing = (await byPhone('+91 98765 43210').expect(200)).body;
    assert.equal(existing.id, 'u-1');
    const fresh = (await byPhone('7000000001').expect(200)).body;
    assert.equal(fresh.phone, '7000000001');
    assert.equal(fresh.profileComplete, false);
    assert.equal((await byPhone('7000000001').expect(200)).body.id, fresh.id); // same account next time
  });
});

describe('account deletion', () => {
  const asPhone = (phone) => ({
    get: (url) => request(app).get(url).set('x-dev-role', 'customer').set('x-dev-phone', phone),
    post: (url) => request(app).post(url).set('x-dev-role', 'customer').set('x-dev-phone', phone),
    put: (url) => request(app).put(url).set('x-dev-role', 'customer').set('x-dev-phone', phone),
    del: (url) => request(app).delete(url).set('x-dev-role', 'customer').set('x-dev-phone', phone),
  });

  it('refuses while an order is in progress, then erases the account once it is closed', async () => {
    const c = asPhone('7000000099');
    const first = (await c.get('/api/customer/me').expect(200)).body;
    await c.put('/api/customer/me').send({ name: 'Delete Me' }).expect(200);
    await c.post('/api/customer/addresses').send(home).expect(201);
    const placed = await c.post('/api/customer/orders').send({ items: [{ productId: 'p-1', qty: 4 }], address: home });
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    const o = placed.body;

    await c.del('/api/customer/me').expect(409);
    await c.post(`/api/customer/orders/${o.id}/cancel`).send({}).expect(200);
    await c.del('/api/customer/me').expect(204);

    // Same number again = a brand-new, empty account; the old order stays but has no personal link left.
    const again = (await c.get('/api/customer/me').expect(200)).body;
    assert.notEqual(again.id, first.id);
    assert.equal(again.addresses.length, 0);
    assert.equal((await c.get('/api/customer/orders').expect(200)).body.items?.length ?? 0, 0);
  });
});
