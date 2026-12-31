// Delivery and extra charges of a phone / walk-in order, for the total shown before saving. These orders are
// Cash on Delivery and have no GPS position, so the first distance row applies. The server decides the final
// amounts (backend/src/lib/charges.js).
export const phoneOrderCharges = (settings, subtotal, deliveryIncluded) => {
  const forCod = (list) => (list || []).filter((r) => r.cod !== false);
  const rows = settings.deliveryChargeSlabs || [];
  const free =
    settings.isDeliveryChargeEnabled === false ||
    settings.deliveryChargeMode === 'included' ||
    deliveryIncluded ||
    (settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove);
  const delivery = free ? 0 : rows.length ? forCod(rows)[0]?.amount || 0 : Number(settings.deliveryCharge) || 0;
  return delivery + forCod(settings.surcharges).reduce((s, x) => s + x.amount, 0);
};
