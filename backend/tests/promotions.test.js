import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app, as, request, reset, start, stop } from './helpers.js';
import { addDays, storeDayKey } from '../src/lib/time.js';
import { __setPushSenderForTests } from '../src/lib/push.js';
import { gateway } from '../src/lib/razorpay.js';
import { Checkout } from '../src/models/Checkout.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { User } from '../src/models/User.js';
import { placePaidCheckout } from '../src/services/orders.js';
import { splitPrice } from '../src/services/combos.js';
import { isBirthday } from '../src/services/coupons.js';

gateway.createOrder = async ({ amount }) => ({ id: `order_${Math.random()}`, amount });

before(start);
after(stop);
beforeEach(async () => {
  await reset();
  await as('admin').put('/api/admin/settings').send({ minOrderValue: 0, deliveryCharge: 0, freeDeliveryAbove: 0, isOpen: true }).expect(200);
});

const admin = as('admin');
const me = as('customer', 'u-1');
const day = (n) => storeDayKey(addDays(new Date(), n));
const address = { house: 'House 12', name: 'Rohit', phone: '9876543210' };
const place = (body, status = 201, who = me, path = '') => who.post(`/api/customer/orders${path}`).send({ address, ...body }).expect(status);
const items = (qty, productId = 'p-1') => [{ productId, qty }];
const message = (res) => res.body.error.message;
const setStock = (stock, id = 'p-1') => admin.patch(`/api/admin/products/${id}/stock`).send({ stock }).expect(200);
const product = (id = 'p-1') => Product.findById(id);

describe('inventory', () => {
  it('leaves products that are not counted alone', async () => {
    assert.equal((await product()).stock, null);
    await place({ items: items(5) });
    assert.equal((await product()).stock, null);
  });

  it('takes stock with an order, stops at 0 and gives it back on cancel, once', async () => {
    await setStock(3);
    assert.match(message(await place({ items: items(4) }, 409)), /Only 3 of .* left/);
    const o = (await place({ items: items(3) })).body;
    assert.equal(o.stockTaken, undefined);
    let p = await product();
    assert.deepEqual([p.stock, p.available], [0, false]);
    assert.match(message(await place({ items: items(1) }, 409)), /out of stock/);

    await me.post(`/api/customer/orders/${o.id}/cancel`).send({}).expect(200);
    await me.post(`/api/customer/orders/${o.id}/cancel`).send({}).expect(409);
    p = await product();
    assert.deepEqual([p.stock, p.available], [3, true]);

    const o2 = (await place({ items: items(2) })).body;
    await admin.post(`/api/admin/orders/${o2.id}/reject`).send({}).expect(200);
    assert.equal((await product()).stock, 3);
  });

  it('never sells the last piece twice', async () => {
    await setStock(1);
    const send = () => me.post('/api/customer/orders').send({ address, items: items(1) });
    const codes = (await Promise.all([send(), send(), send()])).map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 409, 409]);
    assert.equal((await product()).stock, 0);
  });

  it('puts back earlier products when a later one is gone', async () => {
    await setStock(5);
    await setStock(1, 'p-2');
    await place({ items: [...items(2), ...items(2, 'p-2')] }, 409);
    assert.equal((await product()).stock, 5);
  });

  it('takes stock once for an online order, and places it even if the stock ran out while paying', async () => {
    await setStock(5);
    const { checkoutId } = (await place({ items: items(3) }, 201, me, '/online')).body;
    assert.equal((await product()).stock, 5);
    await setStock(2);
    const c = await Checkout.findById(checkoutId);
    const orders = await Promise.all([placePaidCheckout(c, 'pay_1'), placePaidCheckout(c, 'pay_1')]);
    assert.equal(orders[0]._id, orders[1]._id);
    assert.equal((await product()).stock, 0);
    await admin.post(`/api/admin/orders/${orders[0]._id}/reject`).send({}).expect(200);
    assert.equal((await product()).stock, 2); // only what was really taken
  });

  it('switches In Stock with the count', async () => {
    await setStock(0);
    assert.equal((await product()).available, false);
    await admin.patch('/api/admin/products/p-1/availability').send({ available: true }).expect(409);
    await admin.put('/api/admin/products/p-1').send({ available: true }).expect(409);
    await setStock(4);
    assert.equal((await product()).available, true);
    await admin.patch('/api/admin/products/p-1/stock').send({ stock: -1 }).expect(400);
    await me.patch('/api/admin/products/p-1/stock').send({ stock: 1 }).expect(403);
  });

  it('stops counting when a vendor marks a product at 0 as in stock', async () => {
    const v = await User.findOne({ role: 'vendor', approval: 'approved', active: true });
    await Product.updateOne({ _id: 'p-1' }, { $set: { vendorId: v._id, stock: 0, available: false } });
    await as('vendor', v._id).patch('/api/vendor/products/p-1/availability').send({ available: true }).expect(200);
    const p = await product();
    assert.deepEqual([p.stock, p.available], [null, true]);
  });
});

describe('coupons', () => {
  const coupon = (body = {}, status = 201) =>
    admin.post('/api/admin/coupons').send({ title: 'Festive', code: 'save 10', discountType: 'percentage', discountValue: 10, minimumOrder: 50, expiryDate: day(3), ...body }).expect(status);
  const check = (code, subtotal, status = 200, who = me) => who.post('/api/customer/coupons/check').send({ code, subtotal }).expect(status);

  it('takes the discount off COD and online orders, once per customer', async () => {
    assert.equal((await coupon()).body.code, 'SAVE10');
    await coupon({}, 409);
    await coupon({ code: 'BIRTHDAY' }, 409);
    await coupon({ code: 'BIG', discountValue: 101 }, 400);
    await coupon({ code: 'OLD', expiryDate: day(-1) }, 400);

    assert.equal((await check('save10', 200)).body.discount, 20);
    assert.match(message(await check('SAVE10', 40, 400)), /minimum order of ₹50/);
    assert.match(message(await check('NOPE', 100, 400)), /not valid/);
    assert.equal((await me.get('/api/customer/coupons')).body.length, 1);

    const paid = (await place({ items: items(5), couponCode: 'SAVE10' }, 201, me, '/online')).body;
    const c = await Checkout.findById(paid.checkoutId);
    assert.equal(paid.total, c.subtotal - c.discount);
    const o = (await place({ items: items(5), couponCode: 'save10' })).body;
    assert.deepEqual([o.subtotal, o.discount, o.total, o.couponCode, o.referrerId], [100, 10, 90, 'SAVE10', undefined]);
    assert.match(message(await place({ items: items(5), couponCode: 'SAVE10' }, 400)), /already used/);
    assert.equal((await me.get('/api/customer/coupons')).body.length, 0);
    assert.equal((await admin.get('/api/admin/coupons')).body[0].usedCount, 1);

    // A cancelled order gives the coupon back.
    await me.post(`/api/customer/orders/${o.id}/cancel`).send({}).expect(200);
    const online = await placePaidCheckout(c, 'pay_2');
    assert.deepEqual([online.discount, online.couponCode, online.total], [10, 'SAVE10', 90]);
  });

  it('never goes below zero, and can be paused and deleted', async () => {
    const { id } = (await coupon({ code: 'FLAT500', discountType: 'flat', discountValue: 500, minimumOrder: 0 })).body;
    assert.equal((await place({ items: items(1), couponCode: 'FLAT500' })).body.total, 0);
    const other = as('customer', 'u-2');
    assert.match(message(await place({ items: items(1), couponCode: 'FLAT500' }, 400, other, '/online')), /nothing to pay online/);
    await admin.patch(`/api/admin/coupons/${id}`).send({ active: false }).expect(200);
    assert.match(message(await check('FLAT500', 100, 400, other)), /not active/);
    await admin.delete(`/api/admin/coupons/${id}`).expect(204);
  });

  it('tells all customers about a new coupon only when asked', async () => {
    const sent = [];
    __setPushSenderForTests(async (m) => (sent.push(m), null));
    await User.updateOne({ _id: 'u-1' }, { $set: { fcmTokens: ['token-1'] } });
    await coupon({ code: 'QUIET' });
    await coupon({ code: 'LOUD', notify: true });
    for (let i = 0; i < 40 && !sent.length; i++) await new Promise((r) => setTimeout(r, 25));
    __setPushSenderForTests(null);
    assert.equal(sent.length, 1);
    assert.match(sent[0].notification.body, /LOUD/);
    assert.deepEqual(sent[0].tokens, ['token-1']);
  });

  it('gives the birthday coupon on the birthday only, once', async () => {
    assert.ok(isBirthday('2000-02-29', '2027-02-28') && !isBirthday('2000-02-29', '2028-02-28') && isBirthday('2000-02-29', '2028-02-29'));
    const name = 'Rohit Sharma';
    await me.put('/api/customer/me').send({ name, birthDate: '2999-01-01' }).expect(400);
    assert.equal((await me.put('/api/customer/me').send({ name, birthDate: `2000${day(0).slice(4)}` }).expect(200)).body.birthDate.slice(5), day(0).slice(5));
    await me.put('/api/customer/me').send({ name, birthDate: '1999-05-05' }).expect(409);
    await me.put('/api/customer/me').send({ name }).expect(200);
    await check('BIRTHDAY', 100, 400); // offer is off
    await admin.put('/api/admin/settings').send({ isBirthdayOfferEnabled: true, birthdayCouponAmount: 30 }).expect(200);
    assert.equal((await me.get('/api/customer/coupons')).body[0].code, 'BIRTHDAY');
    assert.equal((await place({ items: items(5), couponCode: 'birthday' })).body.total, 70);
    await check('BIRTHDAY', 100, 400);
    assert.match(message(await check('BIRTHDAY', 100, 400, as('customer', 'u-2'))), /birth date/);
  });

  it('rewards both sides of a referral', async () => {
    assert.deepEqual((await me.get('/api/customer/coupons/referral')).body, { enabled: false });
    await admin.put('/api/admin/settings').send({ isReferralEnabled: true, referralRewardFriend: 25, referralRewardReferrer: 15 }).expect(200);
    const { code } = (await me.get('/api/customer/coupons/referral')).body;
    assert.equal((await me.get('/api/customer/coupons/referral')).body.code, code);
    assert.match(message(await check(code, 100, 400)), /your own/);

    await User.create({ _id: 'u-new', role: 'customer', name: 'New Friend', phone: '9000000001' });
    const friend = as('customer', 'u-new');
    const o = (await place({ items: items(5), couponCode: code }, 201, friend)).body;
    assert.deepEqual([o.total, o.referrerId], [75, undefined]);
    assert.match(message(await check(code, 100, 400, friend)), /first order/);
    assert.equal((await me.get('/api/customer/coupons')).body.length, 0); // not before delivery

    await admin.patch(`/api/admin/orders/${o.id}/assign`).send({ deliveryPersonId: 'd-1' }).expect(200);
    for (const status of ['Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered']) await admin.patch(`/api/admin/orders/${o.id}/status`).send({ status }).expect(200);
    const [reward] = (await me.get('/api/customer/coupons')).body;
    assert.equal(reward.discountValue, 15);
    await check(reward.code, 100, 400, friend); // only for the referrer
    assert.equal((await check(reward.code, 100)).body.discount, 15);
    assert.equal((await admin.get('/api/admin/coupons')).body.length, 0);
  });
});

describe('combo offers', () => {
  const ids = ['p-1', 'p-2', 'p-3'];
  const combo = (body = {}, status = 201) =>
    admin.post('/api/admin/combos').send({ title: 'Snack Box', price: 50, pickCount: 2, productIds: ids, startDate: day(0), endDate: day(0), ...body }).expect(status);
  const simple = () => Product.updateMany({ _id: { $in: ids } }, { $set: { sizes: [], available: true, active: true } });

  it('splits the price exactly', () => {
    assert.deepEqual(splitPrice(100, [1, 1, 1]), [34, 33, 33]);
    assert.deepEqual(splitPrice(5, [0, 0]), [3, 2]);
    assert.equal(splitPrice(99, [40, 60, 55]).reduce((a, b) => a + b), 99);
  });

  it('sells the picks at the combo price', async () => {
    await simple();
    await setStock(5);
    const { id } = (await combo()).body;
    const shown = (await request(app).get('/api/customer/combos').expect(200)).body;
    assert.deepEqual([shown[0].id, shown[0].productIds.length, shown[0].pickCount], [id, 3, 2]);

    const picks = [{ productId: 'p-1' }, { productId: 'p-2' }];
    const o = (await place({ items: items(1), combos: [{ comboId: id, qty: 2, picks }] })).body;
    assert.equal(o.subtotal, 20 + 100);
    assert.equal(o.items.length, 3);
    assert.equal(o.items[1].comboName, 'Snack Box');
    assert.equal((await product()).stock, 2); // 1 alone + 2 in combos

    const bad = (p) => place({ combos: [{ comboId: id, qty: 1, picks: p }] }, 409);
    assert.match(message(await bad([picks[0]])), /Pick 2 different items/);
    await bad([picks[0], picks[0]]);
    await bad([picks[0], { productId: 'p-4' }]);
    await place({ combos: [{ comboId: id, qty: 3, picks }] }, 409); // only 2 left
    await place({ combos: [] }, 400);
  });

  it('runs only between its dates while switched on', async () => {
    await simple();
    const shown = async () => (await request(app).get('/api/customer/combos')).body.length;
    await combo({ startDate: day(1), endDate: day(2) });
    assert.equal(await shown(), 0);
    await combo({ startDate: day(1), endDate: day(0) }, 400);
    await combo({ pickCount: 4 }, 400);
    await combo({ productIds: ['p-1', 'nope'] }, 400);
    const { id } = (await combo()).body;
    assert.equal(await shown(), 1);
    await Product.updateMany({ _id: { $in: ['p-1', 'p-2'] } }, { $set: { available: false } });
    assert.equal(await shown(), 0); // not enough left to pick from
    await simple();
    await admin.put(`/api/admin/combos/${id}`).send({ active: false }).expect(200);
    assert.equal(await shown(), 0);
    const picks = [{ productId: 'p-1' }, { productId: 'p-2' }];
    assert.match(message(await place({ combos: [{ comboId: id, qty: 1, picks }] }, 409)), /ended/);
    await admin.delete(`/api/admin/combos/${id}`).expect(204);
  });
});

describe('banners', () => {
  it('shows active banners in order', async () => {
    const add = (b, status = 201) => admin.post('/api/admin/banners').send(b).expect(status);
    const two = (await add({ image: 'https://x.test/2.jpg', displayOrder: 2, categoryId: 'cat-1' })).body;
    await add({ image: 'https://x.test/1.jpg', displayOrder: 1 });
    await add({ image: 'https://x.test/off.jpg', active: false });
    await add({ image: '' }, 400);
    await add({ image: 'x', categoryId: 'nope' }, 400);
    const shown = (await request(app).get('/api/customer/banners').expect(200)).body;
    assert.deepEqual(shown.map((b) => [b.image.slice(-5), b.categoryId]), [['1.jpg', null], ['2.jpg', 'cat-1']]);
    await admin.put(`/api/admin/banners/${two.id}`).send({ displayOrder: 0 }).expect(200);
    assert.equal((await request(app).get('/api/customer/banners')).body[0].id, two.id);
    await admin.delete(`/api/admin/banners/${two.id}`).expect(204);
    await me.get('/api/admin/banners').expect(403);
  });
});

describe('support chat', () => {
  it('carries messages both ways with unread counts', async () => {
    await me.post('/api/customer/support').send({ text: '  ' }).expect(400);
    await me.post('/api/customer/support').send({ text: 'Where is my order?' }).expect(201);
    assert.equal((await admin.get('/api/admin/support/unread')).body.chats, 1);
    const [chat] = (await admin.get('/api/admin/support')).body;
    assert.deepEqual([chat.customer.id, chat.unread, chat.last.text], ['u-1', 1, 'Where is my order?']);

    const sent = [];
    __setPushSenderForTests(async (m) => (sent.push(m), null));
    await User.updateOne({ _id: 'u-1' }, { $set: { fcmTokens: ['token-1'] } });
    await admin.post('/api/admin/support/u-1').send({ text: 'On the way' }).expect(201);
    for (let i = 0; i < 40 && !sent.length; i++) await new Promise((r) => setTimeout(r, 25));
    __setPushSenderForTests(null);
    assert.equal(sent[0].data.type, 'support');

    assert.equal((await admin.get('/api/admin/support/unread')).body.chats, 0);
    assert.equal((await me.get('/api/customer/support/unread')).body.unread, 1);
    await me.post('/api/customer/support/read').expect(204);
    assert.deepEqual((await admin.get('/api/admin/support/u-1')).body.map((m) => [m.from, m.read]), [['customer', true], ['admin', true]]);

    // Nobody sees someone else's chat; the store can write first, but only to customers.
    assert.equal((await as('customer', 'u-2').get('/api/customer/support')).body.length, 0);
    await admin.post('/api/admin/support/u-2').send({ text: 'Hi' }).expect(201);
    await admin.post('/api/admin/support/d-1').send({ text: 'Hi' }).expect(404);
    await me.get('/api/admin/support').expect(403);
  });

  it('is erased with the account', async () => {
    await User.create({ _id: 'u-bye', role: 'customer', name: 'Bye', phone: '9000000002' });
    const bye = as('customer', 'u-bye');
    await bye.post('/api/customer/support').send({ text: 'Hello' }).expect(201);
    await bye.delete('/api/customer/me').expect(204);
    assert.equal((await admin.get('/api/admin/support/u-bye')).body.length, 0);
    assert.equal(await Order.countDocuments({ customerId: 'u-bye' }), 0);
  });
});
