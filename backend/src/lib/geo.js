// Straight-line ("as the crow flies") distance in km between two GPS points (haversine formula).
export const distanceKm = (lat1, lng1, lat2, lng2) => {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
};

export const hasPoint = (lat, lng) => typeof lat === 'number' && typeof lng === 'number';

// Checks an address against the store's delivery radius.
// Returns null when the limit doesn't apply (no radius or no shop location set), else
// { ok, distanceKm (rounded to 0.1, or null when the address has no GPS position), radiusKm }.
export const deliveryRangeCheck = (settings, address) => {
  const radiusKm = settings.deliveryRadiusKm || 0;
  if (radiusKm <= 0 || !hasPoint(settings.storeLat, settings.storeLng)) return null;
  if (!address || !hasPoint(address.lat, address.lng)) return { ok: false, distanceKm: null, radiusKm };
  const d = distanceKm(settings.storeLat, settings.storeLng, address.lat, address.lng);
  return { ok: d <= radiusKm, distanceKm: Math.round(d * 10) / 10, radiusKm };
};
