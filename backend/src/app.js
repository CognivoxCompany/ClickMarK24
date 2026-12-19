import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './lib/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authenticate } from './middleware/auth.js';
import adminRoutes from './routes/admin/index.js';
import deliveryRoutes from './routes/delivery.js';
import vendorRoutes from './routes/vendor.js';
import customerRoutes from './routes/customer.js';
import paymentRoutes from './routes/payments.js';

export const createApp = () => {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));
  // Razorpay webhooks read the raw body (signature check), so they go before express.json().
  app.use('/api/payments', paymentRoutes);
  app.use(express.json({ limit: '1mb' }));

  // Locally uploaded images (UPLOAD_DRIVER=local).
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }));

  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', devAuthBypass: env.authDevBypass }),
  );

  // GET /api/auth/me: who is signed in (any role). The web app calls it right after Firebase sign-in
  // to check the role before opening the admin or delivery pages.
  app.get('/api/auth/me', authenticate, (req, res) => res.json({ role: req.user.role, user: req.user }));

  app.use('/api/admin', adminRoutes);
  app.use('/api/delivery', deliveryRoutes);
  app.use('/api/vendor', vendorRoutes); // vendor app: see routes/vendor.js
  app.use('/api/customer', customerRoutes); // customer app: see routes/customer.js

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};
