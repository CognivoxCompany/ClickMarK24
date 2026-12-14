// Shared test setup: in-memory MongoDB + demo data + the dev auth bypass.
// Env vars are set before the app is imported (dotenv never overrides variables that are already set).
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'memory';
process.env.AUTH_DEV_BYPASS = 'true';
process.env.UPLOAD_DRIVER = 'local';
process.env.FIREBASE_SERVICE_ACCOUNT_PATH = '';
process.env.FIREBASE_PROJECT_ID = '';
// Fake Razorpay keys: tests replace gateway.createOrder, so nothing reaches Razorpay.
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummykey';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';
process.env.SEED_ADMIN_EMAIL = 'admin@clickmark24.test'; // don't pick up the real admin email from .env

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { connectDb, disconnectDb } = await import('../src/db.js');
const { loadDemoData } = await import('../src/seed/loadDemo.js');

export const app = createApp();

export const start = async () => {
  await connectDb('memory');
  await loadDemoData();
};
export const stop = () => disconnectDb();
export const reset = () => loadDemoData();

// as('admin').get('/api/admin/orders'), as('delivery', 'd-1').patch(...)
export const as = (role, userId) => {
  const agent = request(app);
  const wrap = (method) => (url) => {
    let r = agent[method](url).set('x-dev-role', role);
    if (userId) r = r.set('x-dev-user-id', userId);
    return r;
  };
  return { get: wrap('get'), post: wrap('post'), put: wrap('put'), patch: wrap('patch'), delete: wrap('delete') };
};

export { request };
