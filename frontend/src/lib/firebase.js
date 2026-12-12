import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';

// Firebase web config from frontend/.env (VITE_FIREBASE_*). Without it the app keeps the demo (mock) login.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.projectId);

const app = firebaseEnabled ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
if (auth) auth.useDeviceLanguage();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Friendly messages for the Firebase errors people actually hit.
const MESSAGES = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/user-disabled': 'This login has been disabled.',
  'auth/popup-closed-by-user': 'The Google window was closed before signing in.',
  'auth/cancelled-popup-request': 'The Google window was closed before signing in.',
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method is turned off in Firebase (Authentication → Sign-in method).',
  'auth/unauthorized-domain': 'This website address is not allowed in Firebase (Authentication → Settings → Authorized domains).',
  'auth/invalid-phone-number': 'Enter a valid 10-digit mobile number.',
  'auth/missing-phone-number': 'Enter your mobile number.',
  'auth/invalid-verification-code': 'Wrong OTP. Check the code and try again.',
  'auth/code-expired': 'This OTP has expired. Send a new one.',
  'auth/quota-exceeded': 'SMS limit reached for today. Try again later or use email.',
  'auth/captcha-check-failed': 'The security check failed. Reload the page and try again.',
  'auth/network-request-failed': 'No internet connection, or Firebase could not be reached.',
  'auth/requires-recent-login': 'Please sign in again, then change your password.',
  'auth/weak-password': 'The new password must be at least 6 characters.',
};
export const authMessage = (err) => MESSAGES[err?.code] || err?.message || 'Something went wrong';
