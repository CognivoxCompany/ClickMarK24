import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { as, reset, start, stop } from './helpers.js';

before(start);
after(stop);
beforeEach(reset);

// Editing one field must leave every other field as it was (no defaults filled in).
describe('partial edits keep the other fields', () => {
  it('product: changing only the price keeps image, description and switches', async () => {
    await as('admin').patch('/api/admin/products/p-11/status').send({ active: false }).expect(200);
    const before = (await as('admin').get('/api/admin/products/p-11').expect(200)).body;
    const after = (await as('admin').put('/api/admin/products/p-11').send({ price: 55 }).expect(200)).body;
    assert.equal(after.price, 55);
    assert.equal(after.image, before.image);
    assert.equal(after.description, before.description);
    assert.equal(after.available, false); // p-11 is out of stock in the demo data
    assert.equal(after.active, false);
  });

  it('category: renaming keeps image, emoji and active', async () => {
    const list = (await as('admin').get('/api/admin/categories').expect(200)).body;
    const c = list[0];
    await as('admin').put(`/api/admin/categories/${c.id}`).send({ active: false }).expect(200);
    const after = (await as('admin').put(`/api/admin/categories/${c.id}`).send({ name: 'Renamed' }).expect(200)).body;
    assert.equal(after.name, 'Renamed');
    assert.equal(after.emoji, c.emoji);
    assert.equal(after.image, c.image);
    assert.equal(after.active, false);
  });

  it('delivery staff: renaming an inactive person keeps them inactive', async () => {
    const after = (await as('admin').put('/api/admin/delivery-staff/d-3').send({ name: 'Mohan L' }).expect(200)).body;
    assert.equal(after.name, 'Mohan L');
    assert.equal(after.active, false); // d-3 is inactive in the demo data
    assert.equal(after.area, 'Sector 15');
  });

  it('still validates the fields that are sent', async () => {
    const res = await as('admin').put('/api/admin/products/p-1').send({ price: -5 });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.some((d) => d.field === 'body.price'));
  });
});
