import 'dotenv/config';

const bool = (v, def = false) => (v === undefined || v === '' ? def : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));
const num = (v, def) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? def : Number(v));

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: num(process.env.PORT, 5000),
  // "memory" starts a throw-away in-memory MongoDB with demo data (development only).
  mongodbUri: process.env.MONGODB_URI || '',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  // Store "today" is counted in this timezone offset (minutes from UTC). India = 330.
  tzOffsetMinutes: num(process.env.TZ_OFFSET_MINUTES, 330),

  firebase: {
    // Either a path to the service-account JSON file...
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
    // ...or the three fields from it.
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    // .env files store the key on one line with literal "\n".
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  },

  upload: {
    driver: (process.env.UPLOAD_DRIVER || 'local').toLowerCase(), // local | cloudinary
    maxBytes: num(process.env.UPLOAD_MAX_MB, 5) * 1024 * 1024,
    publicBaseUrl: process.env.PUBLIC_BASE_URL || '', // e.g. https://api.clickmark24.in (for local uploads)
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'clickmark24',
  },

  // Razorpay online payments (Dashboard → Account & Settings → API Keys / Webhooks).
  // Online payment is offered to the app only when both keys are set.
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },

  // Dev-only: lets you call the API with an "x-dev-role" header instead of a Firebase token.
  // Works only when NODE_ENV is explicitly "development" or "test". A server with NODE_ENV unset
  // (as on most hosts) or "production" ignores AUTH_DEV_BYPASS, so a copied .env can't open the API.
  authDevBypass: ['development', 'test'].includes(process.env.NODE_ENV) && bool(process.env.AUTH_DEV_BYPASS, false),
};
