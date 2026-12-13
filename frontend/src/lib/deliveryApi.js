import { getApp, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseEnabled } from './firebase';
import { ApiError, apiFetch } from './api';

// Delivery partner pages talk to /api/delivery/* on the backend.
//
// Login, two ways:
//  - Firebase (email + password, or phone OTP). It uses its own named Firebase app, so a delivery login
//    in one tab doesn't replace an admin login in another tab of the same browser.
//  - Dev login (only in `npm run dev`, with VITE_DELIVERY_DEV_LOGIN=true): the demo password signs in as a
//    seeded delivery person through the backend's AUTH_DEV_BYPASS. For local testing before the riders
//    have Firebase accounts.
export const deliveryAuth = firebaseEnabled ? getAuth(initializeApp(getApp().options, 'delivery')) : null;
if (deliveryAuth) deliveryAuth.useDeviceLanguage();

export const devLoginEnabled = import.meta.env.DEV && import.meta.env.VITE_DELIVERY_DEV_LOGIN === 'true';

export const devHeaders = (userId) => ({ 'x-dev-role': 'delivery', 'x-dev-user-id': userId });

// Auth for one request: the Firebase ID token, or the dev-bypass headers.
const authFor = async (session) => {
  if (session?.mode === 'dev') return { headers: devHeaders(session.id) };
  if (!deliveryAuth) throw new ApiError(401, 'Please log in again.');
  await deliveryAuth.authStateReady(); // after a page reload Firebase restores the user asynchronously
  if (!deliveryAuth.currentUser) throw new ApiError(401, 'Please log in again.');
  return { token: await deliveryAuth.currentUser.getIdToken() };
};

export const deliveryFetch = async (session, path, options = {}) => apiFetch(path, { ...options, ...(await authFor(session)) });
