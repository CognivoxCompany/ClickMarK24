// Adds an approved vendor with a ready-to-use email + password login (for testing the Vendor app).
// Usage (from backend/):
//   DOTENV_CONFIG_PATH=.env.production LOGIN_PASSWORD=... node src/seed/addVendorLogin.js vendor@example.com "Shop Name" "Owner Name" 9000000000
// The password comes from LOGIN_PASSWORD so it never shows up in the shell history or the output.
// Creates (or updates) the Firebase user with a verified email and the role claim, then the vendor in MongoDB.
// Real vendors should instead be added in Admin → Vendors and get a password-setup link.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { firebaseAdminAuth } from '../lib/firebase.js';
import { User } from '../models/User.js';
import { newId } from '../models/plugins.js';

const [emailArg, shopName = 'Test Vendor Shop', name = 'Test Vendor', phone = '9000000201'] = process.argv.slice(2);
const email = String(emailArg || '').toLowerCase();
const password = process.env.LOGIN_PASSWORD || '';
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8 || !/^\d{10}$/.test(phone)) {
  console.error('Usage: LOGIN_PASSWORD=<8+ chars> node src/seed/addVendorLogin.js email "Shop" "Name" 10-digit-phone');
  process.exit(1);
}
if (!env.mongodbUri || env.mongodbUri === 'memory') {
  console.error('MONGODB_URI must point to the real database.');
  process.exit(1);
}

const auth = firebaseAdminAuth();
let fbUser;
try {
  fbUser = await auth.getUserByEmail(email);
  fbUser = await auth.updateUser(fbUser.uid, { password, emailVerified: true, disabled: false, displayName: name });
} catch (err) {
  if (err?.code !== 'auth/user-not-found') throw err;
  fbUser = await auth.createUser({ email, password, emailVerified: true, displayName: name });
}
await auth.setCustomUserClaims(fbUser.uid, { role: 'vendor' });

await mongoose.connect(env.mongodbUri);
const existing = await User.findOne({ email });
if (existing && existing.role !== 'vendor') {
  console.error(`${email} is already a ${existing.role}; not changed.`);
  process.exitCode = 1;
} else {
  const fields = { role: 'vendor', approval: 'approved', active: true, loginCreated: true, firebaseUid: fbUser.uid, firebaseUids: [fbUser.uid] };
  const v = existing
    ? await User.findByIdAndUpdate(existing._id, { $set: fields }, { returnDocument: 'after' })
    : await User.create({ _id: newId('v'), email, name, shopName, phone, ...fields });
  console.log(`Vendor ready: ${v.email} (${v._id}), shop "${v.shopName}", approved, Firebase login with verified email.`);
}
await mongoose.disconnect();
