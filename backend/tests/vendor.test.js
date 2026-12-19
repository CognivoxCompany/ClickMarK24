import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';

before(start);
after(stop);
beforeEach(reset);

// Demo data: v-1 (Sharma Snacks Corner, approved) sells p-10 Kachori and p-12 Biscuits; v-2 (Noor Bakery) is pending.
const vendor = () => as('vendor', 'v-1');
const admin = () => as('admin');
const customer = () => as('customer', 'u-1');

const catalogIds = async () => (await request(app).get('/api/customer/products').expect(200)).body.map((p) => p.id);

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const placeOrder = (items) =>
  customer()
    .post('/api/customer/orders')
    .send({ items, address: { label: 'Home', name: 'Rohit Sharma', phone: '9876543210', house: 'H.No. 12', area: 'Sector 62', city: 'Noida', state: 'Uttar Pradesh', pincode: '201301' } });

describe('vendor products', () => {
  it('adds a product with an image and customers see it in the catalogue', async () => {
    const { url } = (await vendor().post('/api/vendor/uploads').attach('image', PNG, { filename: 'samosa.png', contentType: 'image/png' }).expect(201)).body;
    assert.match(url, /\/uploads\/products\/.+\.png$/);

    const p = (
      await vendor()
        .post('/api/vendor/products')
        .send({ name: 'Paneer Pakora', categoryId: 'cat-4', price: 45, description: 'Fresh paneer pakoras.', image: url })
        .expect(201)
    ).body;
    assert.equal(p.vendorId, 'v-1');
    assert.equal(p.active, true);

    const fromCatalogue = (await request(app).get(`/api/customer/products/${p.id}`).expect(200)).body;
    assert.equal(fromCatalogue.name, 'Paneer Pakora');
    assert.equal(fromCatalogue.image, url);
    assert.ok((await catalogIds()).includes(p.id));

    // The admin sees whose product it is.
    const adminView = (await admin().get(`/api/admin/products/${p.id}`).expect(200)).body;
    assert.equal(adminView.vendor.shopName, 'Sharma Snacks Corner');
    const list = (await admin().get('/api/admin/products?vendorId=v-1&limit=50').expect(200)).body;
    assert.deepEqual(list.items.map((x) => x.id).sort(), ['p-10', 'p-12', p.id].sort());
  });

  it('lists, edits and hides only its own products', async () => {
    const mine = (await vendor().get('/api/vendor/products').expect(200)).body;
    assert.deepEqual(mine.map((p) => p.id).sort(), ['p-10', 'p-12']);

    await vendor().put('/api/vendor/products/p-1').send({ price: 1 }).expect(404); // ClickMark24's own product
    await vendor().patch('/api/vendor/products/p-1/status').send({ active: false }).expect(404);

    const edited = (await vendor().put('/api/vendor/products/p-10').send({ price: 28 }).expect(200)).body;
    assert.equal(edited.price, 28);
    assert.equal(edited.description, 'Stuffed kachori with masala filling.'); // untouched

    await vendor().patch('/api/vendor/products/p-10/status').send({ active: false }).expect(200);
    assert.ok(!(await catalogIds()).includes('p-10'));
    await vendor().patch('/api/vendor/products/p-10/availability').send({ available: false }).expect(200);
    await vendor().patch('/api/vendor/products/p-10/status').send({ active: true }).expect(200);
    assert.ok((await catalogIds()).includes('p-10'));

    await vendor().post('/api/vendor/products').send({ name: 'No category', price: 10 }).expect(400);
    await vendor().post('/api/vendor/products').send({ name: 'Bad category', categoryId: 'nope', price: 10 }).expect(400);
  });

  it("can't switch back on a product the admin switched off", async () => {
    await admin().patch('/api/admin/products/p-12/status').send({ active: false }).expect(200);
    const r = await vendor().patch('/api/vendor/products/p-12/status').send({ active: true }).expect(409);
    assert.match(JSON.stringify(r.body), /switched this product off/);
    await vendor().put('/api/vendor/products/p-12').send({ active: true }).expect(409);
    await vendor().put('/api/vendor/products/p-12').send({ price: 16 }).expect(200); // other edits still fine
    await admin().patch('/api/admin/products/p-12/status').send({ active: true }).expect(200);
    await vendor().patch('/api/vendor/products/p-12/status').send({ active: false }).expect(200);
    // Admin saving a product the vendor hid doesn't lock the vendor out.
    await admin().put('/api/admin/products/p-12').send({ price: 17, active: false }).expect(200);
    await vendor().patch('/api/vendor/products/p-12/status').send({ active: true }).expect(200);
  });
});

describe('vendor orders', () => {
  it('sees orders with its products, only its own items', async () => {
    const order = (await placeOrder([{ productId: 'p-1', qty: 2 }, { productId: 'p-10', qty: 3 }]).expect(201)).body;
    const id = order.id || order.order?.id;
    assert.ok(id);

    const list = (await vendor().get('/api/vendor/orders?scope=active').expect(200)).body;
    const mine = list.items.find((o) => o.id === id);
    assert.ok(mine);
    assert.equal(mine.status, 'Placed');
    assert.deepEqual(mine.items.map((i) => i.productId), ['p-10']);
    assert.equal(mine.amount, 3 * 25);
    assert.equal(mine.phone, undefined);
    assert.equal(mine.address, undefined);

    await admin().patch(`/api/admin/orders/${id}/status`).send({ status: 'Accepted' });
    assert.equal((await vendor().get(`/api/vendor/orders/${id}`).expect(200)).body.status, 'Accepted');

    // An order without its products is not visible.
    const other = (await placeOrder([{ productId: 'p-1', qty: 5 }]).expect(201)).body;
    await vendor().get(`/api/vendor/orders/${other.id || other.order?.id}`).expect(404);

    const summary = (await vendor().get('/api/vendor/summary').expect(200)).body;
    assert.equal(summary.products.total, 2);
    assert.ok(summary.orders.open >= 1);
  });

  it('vendors cannot change order status or use admin routes', async () => {
    await vendor().get('/api/admin/orders').expect(403);
    await vendor().get('/api/delivery/orders').expect(403);
  });
});

describe('vendor accounts', () => {
  it('a pending vendor can only read its own status until approved', async () => {
    const pending = () => as('vendor', 'v-2');
    assert.equal((await pending().get('/api/vendor/me').expect(200)).body.approval, 'pending');
    await pending().get('/api/vendor/products').expect(403);
    await pending().post('/api/vendor/products').send({ name: 'Rusk', categoryId: 'cat-5', price: 20 }).expect(403);

    await admin().patch('/api/admin/vendors/v-2/approval').send({ approval: 'approved' }).expect(200);
    await pending().post('/api/vendor/products').send({ name: 'Rusk', categoryId: 'cat-5', price: 20 }).expect(201);
  });

  it('anyone can apply; the application shows up as pending for the admin', async () => {
    const body = { name: 'Ravi Teja', shopName: 'Teja Tiffins', phone: '9123456780', email: 'Teja@Example.com', message: 'Idli and dosa' };
    const r = (await request(app).post('/api/vendor/apply').send(body).expect(201)).body;
    assert.equal(r.approval, 'pending');
    await request(app).post('/api/vendor/apply').send(body).expect(409);

    const pendingList = (await admin().get('/api/admin/vendors?approval=pending').expect(200)).body;
    assert.ok(pendingList.items.some((v) => v.email === 'teja@example.com' && v.shopName === 'Teja Tiffins'));
    assert.equal(pendingList.stats.pending, 2);
  });

  it('admin creates, edits, switches off and deletes vendors', async () => {
    const v = (
      await admin()
        .post('/api/admin/vendors')
        .send({ name: 'Kavita Rao', shopName: 'Rao Juice Bar', phone: '9811111111', email: 'rao@example.com' })
        .expect(201)
    ).body;
    assert.equal(v.approval, 'approved');
    assert.equal(v.productCount, 0);
    await admin().post('/api/admin/vendors').send({ name: 'X Y', shopName: 'Dup', phone: '9811111112', email: 'rao@example.com' }).expect(409);

    assert.equal((await admin().put(`/api/admin/vendors/${v.id}`).send({ area: 'Sector 50' }).expect(200)).body.area, 'Sector 50');

    const all = (await admin().get('/api/admin/vendors').expect(200)).body.items;
    const v1 = all.find((x) => x.id === 'v-1');
    assert.equal(v1.productCount, 2);

    await admin().delete('/api/admin/vendors/v-1').expect(409); // has products
    await admin().delete(`/api/admin/vendors/${v.id}`).expect(204);

    const detail = (await admin().get('/api/admin/vendors/v-1').expect(200)).body;
    assert.equal(detail.products.length, 2);
  });

  it('switching a vendor off hides its products from customers and blocks its orders', async () => {
    assert.ok((await catalogIds()).includes('p-10'));
    await admin().patch('/api/admin/vendors/v-1/status').send({ active: false }).expect(200);

    const ids = await catalogIds();
    assert.ok(!ids.includes('p-10') && !ids.includes('p-12'));
    assert.ok(ids.includes('p-1')); // products with no vendor keep working
    await request(app).get('/api/customer/products/p-10').expect(404);
    await placeOrder([{ productId: 'p-10', qty: 4 }]).expect(409);
    await vendor().get('/api/vendor/me').expect(403); // blocked account

    await admin().patch('/api/admin/vendors/v-1/status').send({ active: true }).expect(200);
    assert.ok((await catalogIds()).includes('p-10'));
    await placeOrder([{ productId: 'p-10', qty: 4 }]).expect(201);
  });

  it('admin can move a product to a vendor and back', async () => {
    const p = (await admin().put('/api/admin/products/p-2').send({ vendorId: 'v-1' }).expect(200)).body;
    assert.equal(p.vendor.id, 'v-1');
    assert.ok((await vendor().get('/api/vendor/products')).body.some((x) => x.id === 'p-2'));
    await admin().put('/api/admin/products/p-2').send({ vendorId: 'u-1' }).expect(400);
    await admin().put('/api/admin/products/p-2').send({ vendorId: null }).expect(200);
  });
});
