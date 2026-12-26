import { env } from '../config/env.js';
import { forbidden, unauthorized, ApiError } from '../lib/errors.js';
import { firebaseAuth } from '../lib/firebase.js';
import { ROLES, User, idPrefixForRole } from '../models/User.js';
import { newId } from '../models/plugins.js';

const last10 = (phone = '') => String(phone).replace(/\D/g, '').slice(-10);

const STAFF = ['admin', 'delivery', 'vendor'];

// Finds the User for a verified Firebase token and remembers its Firebase UID.
// Admins, delivery staff and vendors must already exist (seed / admin panel). They can sign in with
//   - email + password or Google: matched by email, only if Firebase says the email is VERIFIED
//     (otherwise anyone could sign up on Firebase with the admin's email and become admin);
//   - phone OTP: matched by their phone number (the OTP proves the phone).
// Customers sign in with phone OTP and are created on first sign-in.
// Returns { user } or { reason } when no account matches.
const userForToken = async (decoded) => {
  let user = await User.findOne({ $or: [{ firebaseUid: decoded.uid }, { firebaseUids: decoded.uid }] });
  if (user) return { user };

  const email = decoded.email?.toLowerCase();
  const phone = decoded.phone_number ? last10(decoded.phone_number) : '';

  if (email) {
    const staff = await User.findOne({ email, role: { $in: STAFF } });
    if (staff && !decoded.email_verified) {
      return { reason: 'Verify your email first: open the verification link Firebase sent you, then sign in again.', code: 'EMAIL_NOT_VERIFIED' };
    }
    user = staff;
  }
  if (!user && phone) {
    user =
      (await User.findOne({ phone, role: { $in: STAFF } })) ||
      (await User.findOne({ phone, role: 'customer' })) ||
      new User({ _id: newId('u'), role: 'customer', phone, name: decoded.name || '' });
  }
  if (!user) return { reason: 'No Click Mart 24 account for this login. Ask an admin to add you.' };

  if (!user.firebaseUid) user.firebaseUid = decoded.uid;
  user.firebaseUids = [...new Set([...(user.firebaseUids || []), decoded.uid])];
  if (user.role === 'delivery' || user.role === 'vendor') user.loginCreated = true;
  await user.save();
  return { user };
};

// Dev-only: "x-dev-role: admin" (+ optional "x-dev-user-id") instead of a Firebase token.
const devUser = async (req) => {
  const role = String(req.get('x-dev-role')).toLowerCase();
  if (!ROLES.includes(role)) throw unauthorized(`x-dev-role must be one of: ${ROLES.join(', ')}`);
  // Customer app testing: "x-dev-phone: 9876543210" signs in as the customer with that number
  // (created on first use), like a real phone OTP login would.
  const devPhone = last10(req.get('x-dev-phone') || '');
  if (role === 'customer' && /^\d{10}$/.test(devPhone)) {
    return (
      (await User.findOne({ role: 'customer', phone: devPhone })) ||
      (await User.create({ _id: newId('u'), role: 'customer', phone: devPhone, name: '' }))
    );
  }
  const id = req.get('x-dev-user-id');
  if (id) {
    const user = await User.findById(id);
    if (!user || user.role !== role) throw unauthorized('x-dev-user-id does not match a user with that role');
    return user;
  }
  return (
    (await User.findOne({ role, active: true }).sort({ joinedAt: 1 })) ||
    (await User.create({ _id: newId(idPrefixForRole[role]), role, name: `Dev ${role}`, ...(role === 'vendor' ? { approval: 'approved', shopName: 'Dev Shop' } : {}) }))
  );
};

// Sets req.user (a User document). Rejects missing/invalid tokens and blocked accounts.
export const authenticate = async (req, _res, next) => {
  let user;
  if (env.authDevBypass && req.get('x-dev-role')) {
    user = await devUser(req);
  } else {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw unauthorized();
    const auth = firebaseAuth();
    if (!auth) throw new ApiError(503, 'Firebase is not configured on the server (see backend/README.md)');
    let decoded;
    try {
      decoded = await auth.verifyIdToken(token);
    } catch {
      throw unauthorized('Invalid or expired sign-in token');
    }
    const found = await userForToken(decoded);
    if (!found.user) throw new ApiError(403, found.reason, found.code ? { code: found.code } : undefined);
    user = found.user;
  }
  if (!user.active) throw forbidden('This account is blocked or inactive');
  req.user = user;
  next();
};

// Same middleware under the name the customer routes use.
export const requireAuth = authenticate;

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
