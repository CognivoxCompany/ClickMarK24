import { User } from '../models/User.js';

// Vendors whose products customers must not see or order: switched off by an admin (active: false)
// or not approved (pending / rejected). Products with no vendor (Click Mart 24's own) are never affected.
export const hiddenVendorIds = async () =>
  (await User.find({ role: 'vendor', $or: [{ active: false }, { approval: { $ne: 'approved' } }] }, { _id: 1 })).map((v) => v._id);

// Mongo filter part for "product's vendor is switched on" (or it has no vendor).
export const visibleVendorFilter = async () => {
  const hidden = await hiddenVendorIds();
  return hidden.length ? { vendorId: { $nin: hidden } } : {};
};
