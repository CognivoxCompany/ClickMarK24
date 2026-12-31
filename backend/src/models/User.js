import mongoose from 'mongoose';
import { newId, stringId, toJSON } from './plugins.js';

export const ROLES = ['admin', 'delivery', 'customer', 'vendor'];

// Vendor accounts: pending = applied (or added) and waiting for an admin; only approved vendors can use the vendor panel.
export const VENDOR_APPROVAL = ['pending', 'approved', 'rejected'];

const addressSchema = new mongoose.Schema(
  {
    _id: stringId('a'),
    label: { type: String, default: 'Home' }, // Home / Office / Other
    name: { type: String, default: '' }, // receiver's name (customer app)
    phone: { type: String, default: '' }, // receiver's phone (customer app)
    house: { type: String, default: '' },
    area: { type: String, default: '' },
    // One-line address shown by the admin panel. Built from house + area when not given.
    line: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    lat: { type: Number, default: null }, // GPS position from "Use my current location"
    lng: { type: Number, default: null },
    isDefault: { type: Boolean, default: false },
  },
  { toJSON },
);

// One collection for customers, delivery staff, vendors and admins; `role` tells them apart.
const userSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => newId('u') },
    role: { type: String, enum: ROLES, required: true, index: true },
    firebaseUid: { type: String, index: { unique: true, sparse: true } }, // first linked login
    // Every Firebase login linked to this person (email, Google and phone sign-ins each get their own UID).
    firebaseUids: { type: [String], default: undefined, index: true },
    name: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true, index: true }, // 10 digits, no +91
    email: { type: String, default: '', trim: true, lowercase: true },
    active: { type: Boolean, default: true }, // false = blocked customer / inactive staff

    // customers
    addresses: { type: [addressSchema], default: [] }, // the one with isDefault: true is the default
    birthDate: { type: String, default: undefined }, // YYYY-MM-DD, for the birthday coupon
    referralCode: { type: String, index: { unique: true, sparse: true } }, // services/coupons.js
    notificationsReadAt: { type: Date, default: undefined }, // when the customer last opened the announcements
    fcmTokens: { type: [String], default: undefined }, // push notification tokens, one per signed-in phone (lib/push.js)

    // delivery staff
    area: { type: String, default: '' },
    loginCreated: { type: Boolean, default: false },
    online: { type: Boolean, default: false }, // Online / Offline switch on the delivery dashboard

    // vendors (shops / partners selling through Click Mart 24). `loginCreated` and `area` are shared with delivery staff.
    shopName: { type: String, default: '', trim: true },
    approval: { type: String, enum: VENDOR_APPROVAL, default: undefined },
    commissionPercent: { type: Number, default: undefined, min: 0, max: 100 }, // null / missing = the store's default rate
    note: { type: String, default: undefined }, // vendor's application message

    // admins
    title: { type: String, default: '' }, // e.g. "Super Admin"

    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, toJSON },
);

userSchema.index({ role: 1, email: 1 });

export const User = mongoose.model('User', userSchema);

export const idPrefixForRole = { admin: 'adm', delivery: 'd', customer: 'u', vendor: 'v' };
