import { readFileSync } from 'node:fs';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from '../config/env.js';
import { ApiError } from './errors.js';

let auth = null;
let testOverride = false;

// Full Admin access: a service-account key (file path, or the three fields).
export const hasServiceAccount = () => {
  const { serviceAccountPath, projectId, clientEmail, privateKey } = env.firebase;
  return Boolean(serviceAccountPath || (projectId && clientEmail && privateKey));
};

// Sign-in checks only need the project ID: verifyIdToken uses Google's public keys.
export const firebaseConfigured = () => hasServiceAccount() || Boolean(env.firebase.projectId);

// Returns the Firebase Admin Auth client, or null when Firebase is not configured at all.
// With only FIREBASE_PROJECT_ID it can verify ID tokens, but not create or change users.
export const firebaseAuth = () => {
  if (auth || testOverride) return auth;
  const { serviceAccountPath, projectId, clientEmail, privateKey } = env.firebase;
  let options;
  if (serviceAccountPath) {
    options = { credential: cert(JSON.parse(readFileSync(serviceAccountPath, 'utf8'))) };
  } else if (projectId && clientEmail && privateKey) {
    options = { credential: cert({ projectId, clientEmail, privateKey }) };
  } else if (projectId) {
    options = { projectId };
  } else {
    return null;
  }
  const app = getApps()[0] || initializeApp(options);
  auth = getAuth(app);
  return auth;
};

// For routes that create, change or delete Firebase users.
export const firebaseAdminAuth = () => {
  if (testOverride) return auth;
  if (!hasServiceAccount()) {
    throw new ApiError(503, 'Managing Firebase logins needs the Firebase service-account key on the server (see backend/README.md)');
  }
  return firebaseAuth();
};

// Test hook: lets tests swap in a fake verifier (null restores normal behaviour).
export const __setFirebaseAuthForTests = (fake) => {
  auth = fake;
  testOverride = Boolean(fake);
};
