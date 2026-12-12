import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { as, reset, start, stop } from './helpers.js';
import { storeDayKey } from '../src/lib/time.js';

before(start);
after(stop);
beforeEach(reset);

// Demo data: d-1 (Rakesh) has one Preparing, one Picked Up and one Out for Delivery order,
// plus delivered orders over the past 20 days.
const rider = () => as('delivery', 'd-1');

describe('delivery dashboard', () => {
  it('summary matches the order lists', async () => {
    const summary = (await rider().get('/api/delivery/summary').expect(200)).body;
    const active = (await rider().get('/api/delivery/orders?scope=active')).body;
    const today = (await rider().get(`/api/delivery/orders?scope=history&date=${summary.date}`)).body;
    const all = (await rider().get('/api/delivery/orders?scope=history&days=365')).body;

    assert.equal(summary.date, storeDayKey(new Date()));
    assert.equal(summary.active.total, active.length);
    assert.equal(summary.active.pickedUp, active.filter((o) => o.status === 'Picked Up').length);
    assert.equal(summary.active.outForDelivery, active.filter((o) => o.status === 'Out for Delivery').length);
    assert.equal(summary.active.assigned, active.filter((o) => ['Placed', 'Accepted', 'Preparing'].includes(o.status)).length);
    assert.equal(summary.active.pickedUp, 1);
    assert.equal(summary.active.outForDelivery, 1);
    assert.equal(summary.today.delivered, today.length);
    assert.equal(summary.today.codCollected, today.reduce((s, o) => s + o.total, 0));
    assert.equal(summary.totalDelivered, all.length);
    assert.equal(summary.online, false);
  });

  it('filters the active list by status for the tabs', async () => {
    const picked = (await rider().get('/api/delivery/orders?scope=active&status=Picked%20Up').expect(200)).body;
    assert.equal(picked.length, 1);
    assert.equal(picked[0].status, 'Picked Up');
    assert.equal((await rider().get('/api/delivery/orders?status=Delivered')).status, 400);
  });

  it('saves the Online / Offline switch', async () => {
    const me = (await rider().patch('/api/delivery/me/online').send({ online: true }).expect(200)).body;
    assert.equal(me.online, true);
    assert.equal((await rider().get('/api/delivery/summary')).body.online, true);
    assert.equal((await rider().get('/api/delivery/me')).body.online, true);
    assert.equal((await rider().patch('/api/delivery/me/online').send({ online: 'yes' })).status, 400);
  });
});

describe('delivered history', () => {
  it('lists only my delivered orders, newest delivery first, with deliveredAt', async () => {
    const list = (await rider().get('/api/delivery/orders?scope=history&days=30').expect(200)).body;
    assert.ok(list.length > 0);
    assert.ok(list.every((o) => o.status === 'Delivered' && o.deliveryPersonId === 'd-1' && o.deliveredAt));
    const times = list.map((o) => new Date(o.deliveredAt).getTime());
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
  });

  it('searches by order ID or customer and filters by delivery day', async () => {
    const list = (await rider().get('/api/delivery/orders?scope=history&days=30')).body;
    const target = list.at(-1);

    const byId = (await rider().get(`/api/delivery/orders?scope=history&days=30&q=${target.id.toLowerCase()}`)).body;
    assert.deepEqual(byId.map((o) => o.id), [target.id]);

    const name = target.customerName.split(' ')[0];
    const byName = (await rider().get(`/api/delivery/orders?scope=history&days=30&q=${encodeURIComponent(name)}`)).body;
    assert.ok(byName.length > 0 && byName.every((o) => o.customerName.includes(name)));

    const day = storeDayKey(new Date(target.deliveredAt));
    const byDay = (await rider().get(`/api/delivery/orders?scope=history&date=${day}`)).body;
    assert.ok(byDay.some((o) => o.id === target.id));
    assert.ok(byDay.every((o) => storeDayKey(new Date(o.deliveredAt)) === day));

    assert.equal((await rider().get('/api/delivery/orders?scope=history&date=13-12-2026')).status, 400);
  });
});

describe('order details and delivering', () => {
  it('returns item pictures and categories, and 404 for another rider', async () => {
    const [order] = (await rider().get('/api/delivery/orders?scope=active&status=Picked%20Up')).body;
    const details = (await rider().get(`/api/delivery/orders/${order.id}`).expect(200)).body;
    assert.equal(details.order.id, order.id);
    assert.equal(details.items.length, order.items.length);
    assert.ok(details.items.every((i) => i.image.startsWith('/products/') && i.category?.name));
    assert.equal(details.codAmount, order.total);
    assert.ok(details.pickup.phone);
    assert.equal(details.deliveredAt, null);

    assert.equal((await as('delivery', 'd-2').get(`/api/delivery/orders/${order.id}`)).status, 404);
  });

  it('delivering an order updates the summary and the history', async () => {
    const before = (await rider().get('/api/delivery/summary')).body;
    const [order] = (await rider().get('/api/delivery/orders?scope=active&status=Out%20for%20Delivery')).body;

    const done = (await rider().patch(`/api/delivery/orders/${order.id}/status`).send({ status: 'Delivered' }).expect(200)).body;
    assert.equal(done.status, 'Delivered');
    assert.equal(done.history.at(-1).by, 'Rakesh Kumar');

    const after = (await rider().get('/api/delivery/summary')).body;
    assert.equal(after.active.outForDelivery, before.active.outForDelivery - 1);
    assert.equal(after.today.delivered, before.today.delivered + 1);
    assert.equal(after.today.codCollected, before.today.codCollected + order.total);
    assert.equal(after.totalDelivered, before.totalDelivered + 1);

    const history = (await rider().get('/api/delivery/orders?scope=history&days=1')).body;
    assert.equal(history[0].id, order.id);

    // Can't go backwards.
    assert.equal((await rider().patch(`/api/delivery/orders/${order.id}/status`).send({ status: 'Out for Delivery' })).status, 409);
  });
});
