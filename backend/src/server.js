import { createApp } from './app.js';
import { connectDb, disconnectDb } from './db.js';
import { env } from './config/env.js';
import { firebaseConfigured, hasServiceAccount } from './lib/firebase.js';
import { loadDemoData } from './seed/loadDemo.js';

const start = async () => {
  const { inMemory } = await connectDb();
  if (inMemory) {
    const counts = await loadDemoData();
    console.log(`In-memory MongoDB with demo data loaded: ${JSON.stringify(counts)} (data is lost on restart)`);
  }
  const server = createApp().listen(env.port, () => {
    console.log(`Click Mart 24 API on http://localhost:${env.port}/api  (env: ${env.nodeEnv})`);
    if (env.authDevBypass) console.warn('⚠  AUTH_DEV_BYPASS is ON: requests with an x-dev-role header skip Firebase. Never enable this in production.');
    if (!firebaseConfigured()) console.warn('Firebase not configured: only dev-bypass requests can sign in.');
    else if (!hasServiceAccount()) console.warn('Firebase: sign-ins are checked, but creating delivery logins needs the service-account key.');
    console.log(`Image uploads: ${env.upload.driver}`);
  });

  const stop = async () => {
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
};

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
