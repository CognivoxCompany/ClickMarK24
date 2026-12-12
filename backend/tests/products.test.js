import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { app, as, request, start, stop } from './helpers.js';
import { UPLOAD_DIR } from '../src/lib/upload.js';

const uploaded = [];
before(start);
after(async () => {
  await Promise.all(uploaded.map((f) => rm(f, { force: true })));
  await stop();
});

// 1x1 transparent PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

describe('products CRUD', () => {
  let id;

  it('creates a product', async () => {
    const res = await as('admin')
      .post('/api/admin/products')
      .send({ name: 'Tulsi Chai', categoryId: 'cat-1', price: 25, description: 'With fresh tulsi.' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.match(res.body.id, /^p-/);
    assert.equal(res.body.available, true);
    assert.equal(res.body.active, true);
    id = res.body.id;
  });

  it('validates the body (400) and the category (400)', async () => {
    const bad = await as('admin').post('/api/admin/products').send({ name: 'X', price: -5 });
    assert.equal(bad.status, 400);
    const fields = bad.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('body.name') && fields.includes('body.price'));
    const noCat = await as('admin').post('/api/admin/products').send({ name: 'Ghost', categoryId: 'cat-404', price: 10 });
    assert.equal(noCat.status, 400);
  });

  it('reads, lists and filters', async () => {
    assert.equal((await as('admin').get(`/api/admin/products/${id}`)).body.name, 'Tulsi Chai');
    const list = (await as('admin').get('/api/admin/products?categoryId=cat-1&q=tulsi')).body;
    assert.equal(list.total, 1);
    assert.equal(list.stats.total, 17);
    const out = (await as('admin').get('/api/admin/products?available=false')).body;
    assert.ok(out.items.every((p) => p.available === false));
  });

  it('updates, toggles availability and enable/disable', async () => {
    assert.equal((await as('admin').put(`/api/admin/products/${id}`).send({ price: 30 })).body.price, 30);
    assert.equal((await as('admin').patch(`/api/admin/products/${id}/availability`).send({ available: false })).body.available, false);
    assert.equal((await as('admin').patch(`/api/admin/products/${id}/status`).send({ active: false })).body.active, false);
  });

  it('uploads an image (local driver)', async () => {
    const res = await as('admin').post(`/api/admin/products/${id}/image`).attach('image', PNG, { filename: 'tulsi.png', contentType: 'image/png' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.match(res.body.image, /\/uploads\/products\/.+\.png$/);
    const file = path.join(UPLOAD_DIR, 'products', res.body.image.split('/').pop());
    uploaded.push(file);
    assert.ok(existsSync(file));
    const served = await request(app).get(new URL(res.body.image).pathname);
    assert.equal(served.status, 200);
  });

  it('refuses non-image uploads (400)', async () => {
    const res = await as('admin').post(`/api/admin/products/${id}/image`).attach('image', Buffer.from('hi'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(res.status, 400);
  });

  it('deletes', async () => {
    assert.equal((await as('admin').delete(`/api/admin/products/${id}`)).status, 204);
    assert.equal((await as('admin').get(`/api/admin/products/${id}`)).status, 404);
    assert.equal((await as('admin').delete(`/api/admin/products/${id}`)).status, 404);
  });

  it('is admin-only (403 for delivery staff)', async () => {
    assert.equal((await as('delivery').post('/api/admin/products').send({ name: 'Nope', categoryId: null, price: 1 })).status, 403);
  });
});

describe('categories', () => {
  it('adds at the end of the sort order, reorders, and uncategorises products on delete', async () => {
    const created = (await as('admin').post('/api/admin/categories').send({ name: 'Juices' })).body;
    assert.equal(created.sortOrder, 6);
    const reordered = (await as('admin').post('/api/admin/categories/reorder').send({ ids: [created.id, 'cat-1'] })).body;
    assert.equal(reordered[0].id, created.id);

    const del = (await as('admin').delete('/api/admin/categories/cat-5')).body;
    assert.equal(del.productsUncategorised, 2);
    const none = (await as('admin').get('/api/admin/products?categoryId=none')).body;
    assert.equal(none.total, 2);
  });
});
