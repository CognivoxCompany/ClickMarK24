import mongoose from 'mongoose';
import { env } from './config/env.js';

let memoryServer = null;

// Connects to MONGODB_URI. MONGODB_URI=memory (development only) starts a throw-away
// in-memory MongoDB; returns { inMemory: true } so the caller can load demo data.
export const connectDb = async (uri = env.mongodbUri) => {
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in (or use MONGODB_URI=memory for local testing).');
  let inMemory = false;
  if (uri === 'memory') {
    if (env.isProd) throw new Error('MONGODB_URI=memory is not allowed in production');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('clickmark24');
    inMemory = true;
  }
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  return { inMemory };
};

export const disconnectDb = async () => {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = null;
};
