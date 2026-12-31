import { distanceKm, hasPoint } from './geo.js';
import { env } from '../config/env.js';

// Distance-based charges from admin Settings → Delivery & Payments. Rows are { upToKm, ... }, nearest first.
// customer_app/lib/data/models.dart (StoreSettings) has the same rules to show the price before ordering.

// Km from the shop to an address, or null when either has no GPS position.
export const distanceFromShop = (settings, address) =>
  hasPoint(settings.storeLat, settings.storeLng) && hasPoint(address?.lat, address?.lng)
    ? distanceKm(settings.storeLat, settings.storeLng, address.lat, address.lng)
    : null;

// The first row that covers the distance; past the last row, the last one. Unknown distance: the first (nearest) row.
export const rowFor = (rows, km) => (km === null ? rows[0] : rows.find((r) => km <= r.upToKm) || rows.at(-1));

// The COD / Online ticks of a row.
export const appliesTo = (row, paymentMethod) => (paymentMethod === 'Online' ? row.online !== false : row.cod !== false);

export const deliveryFee = (settings, km, paymentMethod) => {
  if (settings.isDeliveryChargeEnabled === false) return 0;
  if (!settings.deliveryChargeSlabs.length) return settings.deliveryCharge; // no rows yet: one charge for every distance
  return rowFor(settings.deliveryChargeSlabs.filter((r) => appliesTo(r, paymentMethod)), km)?.amount ?? 0;
};

export const riderPayout = (settings, km) => rowFor(settings.riderPayoutSlabs, km)?.amount ?? 0;

// { minOrder, cutoffTime } for a distance.
export const minimumOrder = (settings, km) => {
  const row = rowFor(settings.minOrderSlabs, km);
  return row ? { minOrder: row.minOrder, cutoffTime: row.cutoffTime } : { minOrder: settings.minOrderValue, cutoffTime: '' };
};

export const extraCharges = (settings, paymentMethod) =>
  settings.surcharges.filter((s) => s.amount > 0 && appliesTo(s, paymentMethod)).map((s) => ({ name: s.name, amount: s.amount }));

// "21:05" in the store's timezone.
export const storeClock = (now = new Date()) => new Date(now.getTime() + env.tzOffsetMinutes * 60 * 1000).toISOString().slice(11, 16);

// "21:00" → "9:00 PM"
export const time12 = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
