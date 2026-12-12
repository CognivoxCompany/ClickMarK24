import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  RecaptchaVerifier,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { DEMO_ADMIN, DEMO_DELIVERY_PASSWORD } from '../data/mockData';
import { auth, authMessage, firebaseEnabled, googleProvider } from '../lib/firebase';
import { apiFetch } from '../lib/api';

// Login for the admin and delivery pages. Each role keeps its own session so both can be tested in one browser.
// Admin: Firebase Auth (email + password, Google, phone OTP), then the backend (GET /api/auth/me) confirms the
// role is "admin". Without Firebase config in frontend/.env it falls back to the demo login below.
// Delivery: still the demo login (mock data).
// The customer app is built separately in Flutter (customer_app/).
const STORAGE_KEY = 'cm24-sessions';
// Demo only: lets "Change Password" in Settings work without Firebase.
const PW_KEY = 'cm24-admin-demo-password';
const adminPassword = () => localStorage.getItem(PW_KEY) || DEMO_ADMIN.password;
const AuthContext = createContext(null);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (err) => {
  throw new Error(authMessage(err));
};

export function AuthProvider({ children }) {
  const [sessions, setSessions] = useState(() => JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  const recaptcha = useRef(null);

  const setSession = (role, session) =>
    setSessions((prev) => {
      const next = { ...prev, [role]: session };
      if (!session) delete next[role];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });

  // If the Firebase session ends (signed out elsewhere, expired, "remember me" off and browser closed),
  // close the admin session too.
  useEffect(() => {
    if (!firebaseEnabled) return undefined;
    return onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) setSessions((prev) => (prev.admin?.provider ? (setSessionSync('admin', null, prev)) : prev));
    });
  }, []);

  // After any Firebase sign-in: ask the backend who this is. Only role "admin" may open the admin panel.
  const finishAdminLogin = async (fbUser, provider) => {
    let me;
    try {
      me = await apiFetch('/api/auth/me', { token: await fbUser.getIdToken() });
    } catch (err) {
      if (err.details?.code === 'EMAIL_NOT_VERIFIED') {
        await sendEmailVerification(fbUser).catch(() => {});
        await signOut(auth);
        throw new Error(`We sent a verification link to ${fbUser.email}. Open it, then sign in again.`);
      }
      await signOut(auth);
      throw err;
    }
    if (me.role !== 'admin') {
      await signOut(auth);
      throw new Error('This account is not an admin account.');
    }
    const u = me.user;
    setSession('admin', { id: u.id, name: u.name || 'Admin', email: u.email, phone: u.phone, title: u.title, role: 'admin', provider });
  };

  const applyPersistence = (remember) => setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);

  const loginAdmin = async (email, password, remember = true) => {
    if (!firebaseEnabled) {
      await wait(400);
      if (email.trim().toLowerCase() !== DEMO_ADMIN.email || password !== adminPassword()) throw new Error('Invalid email or password');
      return setSession('admin', { email: DEMO_ADMIN.email, name: DEMO_ADMIN.name, role: 'admin' });
    }
    await applyPersistence(remember);
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password).catch(fail);
    await finishAdminLogin(cred.user, 'password');
  };

  const loginAdminWithGoogle = async (remember = true) => {
    await applyPersistence(remember);
    const cred = await signInWithPopup(auth, googleProvider).catch(fail);
    await finishAdminLogin(cred.user, 'google');
  };

  // Phone OTP, step 1. `containerId` is an element for the invisible reCAPTCHA. Returns a confirmation for step 2.
  const sendAdminOtp = async (phone10, containerId, remember = true) => {
    await applyPersistence(remember);
    if (!recaptcha.current) recaptcha.current = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
    try {
      return await signInWithPhoneNumber(auth, `+91${phone10}`, recaptcha.current);
    } catch (err) {
      recaptcha.current?.clear();
      recaptcha.current = null;
      return fail(err);
    }
  };

  // Phone OTP, step 2.
  const verifyAdminOtp = async (confirmation, code) => {
    const cred = await confirmation.confirm(code).catch(fail);
    await finishAdminLogin(cred.user, 'phone');
  };

  const resetAdminPassword = async (email) => {
    if (!firebaseEnabled) throw new Error('Password reset needs Firebase.');
    await sendPasswordResetEmail(auth, email.trim()).catch(fail);
  };

  // A fresh Firebase ID token for backend calls (null in demo mode).
  const getAdminToken = () => (firebaseEnabled && auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null));

  // staffList comes from DataContext so newly added delivery staff can log in too.
  const loginDelivery = async (email, password, staffList) => {
    await wait(400);
    const person = staffList.find((d) => d.email === email.trim().toLowerCase());
    if (!person || password !== DEMO_DELIVERY_PASSWORD) throw new Error('Invalid email or password');
    if (!person.active) throw new Error('Your account is inactive. Contact the admin.');
    if (person.loginCreated === false) throw new Error('Your login has not been created yet. Contact the admin.');
    setSession('delivery', { id: person.id, name: person.name, email: person.email, role: 'delivery' });
  };

  const logout = (role) => {
    if (role === 'admin' && firebaseEnabled && sessions.admin?.provider) signOut(auth).catch(() => {});
    setSession(role, null);
  };

  const changeAdminPassword = async (current, next) => {
    const fbUser = firebaseEnabled ? auth.currentUser : null;
    if (!fbUser) {
      await wait(400);
      if (current !== adminPassword()) throw new Error('Current password is wrong');
      return localStorage.setItem(PW_KEY, next);
    }
    if (!fbUser.email || !fbUser.providerData.some((p) => p.providerId === 'password')) {
      throw new Error('You signed in with Google or phone OTP, so there is no ClickMark24 password to change.');
    }
    await reauthenticateWithCredential(fbUser, EmailAuthProvider.credential(fbUser.email, current)).catch(fail);
    await updatePassword(fbUser, next).catch(fail);
  };

  return (
    <AuthContext.Provider
      value={{
        admin: sessions.admin || null,
        delivery: sessions.delivery || null,
        firebaseEnabled,
        loginAdmin,
        loginAdminWithGoogle,
        sendAdminOtp,
        verifyAdminOtp,
        resetAdminPassword,
        getAdminToken,
        loginDelivery,
        logout,
        changeAdminPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Removes a role's session inside a setSessions updater (keeps localStorage in step).
function setSessionSync(role, session, prev) {
  const next = { ...prev, [role]: session };
  if (!session) delete next[role];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
