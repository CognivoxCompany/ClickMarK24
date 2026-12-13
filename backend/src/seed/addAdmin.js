// Adds an admin who can sign in to the admin panel (Google, or email + password in Firebase).
// Usage: node src/seed/addAdmin.js someone@gmail.com "Their Name"
// Uses MONGODB_URI from backend/.env. Does nothing if that email is already an admin.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { newId } from '../models/plugins.js';

const [email, ...nameParts] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: node src/seed/addAdmin.js email@example.com "Name"');
  process.exit(1);
}
if (!env.mongodbUri || env.mongodbUri === 'memory') {
  console.error('MONGODB_URI in backend/.env must point to the real database.');
  process.exit(1);
}

await mongoose.connect(env.mongodbUri);
const lower = email.toLowerCase();
const existing = await User.findOne({ email: lower });
if (existing) {
  console.log(existing.role === 'admin' ? `${lower} is already an admin (${existing._id}).` : `${lower} is already a ${existing.role}; not changed.`);
} else {
  const u = await User.create({ _id: newId('adm'), role: 'admin', email: lower, name: nameParts.join(' ') || 'Admin', title: 'Admin', active: true });
  console.log(`Added admin ${u.email} (${u._id}).`);
}
console.log('Admins now:', (await User.find({ role: 'admin' }, { email: 1 })).map((a) => a.email).join(', '));
await mongoose.disconnect();
