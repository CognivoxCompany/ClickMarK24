import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { app, as, request, start, stop } from './helpers.js';
import { __setFirebaseAuthForTests } from '../src/lib/firebase.js';
import { User } from '../src/models/User.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

before(start);
after(async () => {
  __setFirebaseAuthForTests(null);
  await stop();
});

describe('role guard', () => {
  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/admin/orders');
    assert.equal(res.status, 401);
    assert.ok(res.body.error.message);
  });

  it('rejects an unknown x-dev-role (401)', async () => {
    const res = await request(app).get('/api/admin/orders').set('x-dev-role', 'superuser');
    assert.equal(res.status, 401);
  });

  it('lets an admin into admin routes', async () => {
    const res = await as('admin').get('/api/admin/dashboard');
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.orders.total, 'number');
  });

  it('keeps customers and delivery staff out of admin routes (403)', async () => {
    assert.equal((await as('customer').get('/api/admin/orders')).status, 403);
    assert.equal((await as('delivery').get('/api/admin/orders')).status, 403);
  });

  it('keeps admins and customers out of delivery routes (403)', async () => {
    assert.equal((await as('admin').get('/api/delivery/orders')).status, 403);
    assert.equal((await as('customer').get('/api/delivery/orders')).status, 403);
  });

  it('blocks a blocked customer (403)', async () => {
    // u-5 is inactive in the demo data
    const res = await as('customer', 'u-5').get('/api/admin/orders');
    assert.equal(res.status, 403);
    assert.match(res.body.error.message, /blocked/);
  });

});

describe('Firebase tokens', () => {
  const fake = {
    verifyIdToken: async (token) => {
      if (token === 'admin-token') return { uid: 'fb-admin', email: 'admin@clickmark24.test', email_verified: true };
      if (token === 'admin-google-token') return { uid: 'fb-admin-google', email: 'Admin@ClickMark24.test', email_verified: true };
      if (token === 'admin-phone-token') return { uid: 'fb-admin-phone', phone_number: '+919000000099' };
      if (token === 'unverified-admin-token') return { uid: 'fb-fake', email: 'admin@clickmark24.test', email_verified: false };
      if (token === 'new-customer-token') return { uid: 'fb-new', phone_number: '+919876500000' };
      throw new Error('bad token');
    },
  };
  before(() => __setFirebaseAuthForTests(fake));

  it('rejects an invalid token (401)', async () => {
    const res = await request(app).get('/api/admin/orders').set('authorization', 'Bearer nope');
    assert.equal(res.status, 401);
  });

  it('links the seeded admin by email on first sign-in', async () => {
    const res = await request(app).get('/api/admin/profile').set('authorization', 'Bearer admin-token');
    assert.equal(res.status, 200);
    assert.equal(res.body.id, 'adm-1');
    assert.equal((await User.findById('adm-1')).firebaseUid, 'fb-admin');
  });

  it('refuses an unverified email that matches the admin (403)', async () => {
    const res = await request(app).get('/api/auth/me').set('authorization', 'Bearer unverified-admin-token');
    assert.equal(res.status, 403);
    assert.equal(res.body.error.details.code, 'EMAIL_NOT_VERIFIED');
  });

  it('links Google and phone-OTP logins to the same admin', async () => {
    const google = await request(app).get('/api/auth/me').set('authorization', 'Bearer admin-google-token');
    assert.equal(google.status, 200);
    assert.equal(google.body.role, 'admin');
    const phone = await request(app).get('/api/auth/me').set('authorization', 'Bearer admin-phone-token');
    assert.equal(phone.body.user.id, 'adm-1'); // admin phone in the demo data is 9000000099
    const admin = await User.findById('adm-1');
    assert.deepEqual(admin.firebaseUids.sort(), ['fb-admin', 'fb-admin-google', 'fb-admin-phone']);
  });

  it('creates a customer on first phone-OTP sign-in, who cannot use admin routes', async () => {
    const admin = await request(app).get('/api/admin/orders').set('authorization', 'Bearer new-customer-token');
    assert.equal(admin.status, 403);
    const created = await User.findOne({ firebaseUid: 'fb-new' });
    assert.equal(created.role, 'customer');
    assert.equal(created.phone, '9876500000');
  });
});

describe('dev bypass flag', () => {
  const readFlag = (extraEnv) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', "import { env } from './src/config/env.js'; console.log(env.authDevBypass)"], {
      cwd: backendDir,
      // DOTENV_CONFIG_PATH points at a missing file so the local .env is not read.
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, DOTENV_CONFIG_PATH: 'no-such.env', ...extraEnv },
    })
      .toString()
      .trim();

  it('is off by default', () => assert.equal(readFlag({}), 'false'));
  it('stays off in production even when set', () => assert.equal(readFlag({ NODE_ENV: 'production', AUTH_DEV_BYPASS: 'true' }), 'false'));
});
