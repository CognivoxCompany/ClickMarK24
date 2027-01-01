import { badRequest, conflict, notFound } from '../lib/errors.js';
import { CANCEL_ON_REQUEST, CLOSED_STATUSES, NEEDS_DELIVERY_PERSON, canMove } from '../lib/orderFlow.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { User } from '../models/User.js';
import { getSettings } from '../models/Settings.js';
import { addressLine } from '../middleware/validate.js';
import { nextOrderId } from '../models/Counter.js';
import { Checkout } from '../models/Checkout.js';
import { newId } from '../models/plugins.js';
import { gateway } from '../lib/razorpay.js';
import { notifyOrderStatus, pushToUser } from '../lib/push.js';
import { hiddenVendorIds } from '../lib/vendors.js';
import { deliveryRangeCheck } from '../lib/geo.js';
import { deliveryFee, distanceFromShop, extraCharges, minimumOrder, riderPayout, storeClock, time12 } from '../lib/charges.js';
import { commissionOn, rateFor } from '../lib/commission.js';
import { liveCombos, splitPrice } from './combos.js';
import { applyCoupon, rewardReferrer } from './coupons.js';
import { giveBack, stockProblems, takeStock } from './stock.js';
import { cancelAsked, orderAssigned, orderMoved, orderPlaced } from './notices.js';

const byLabel = (user) =>
  user.role === 'admin' ? 'Admin' : user.role === 'delivery' ? user.name || 'Delivery' : 'Customer';

// Moves an order to a new status, if the flow allows it for this user's role.
// The status check is part of the update query, so two people clicking at once can't both win.
export const changeStatus = async (orderId, to, user, note) => {
  const order = await Order.findById(orderId);
  if (!order) throw notFound('Order');
  if (user.role === 'delivery' && order.deliveryPersonId !== user._id) throw notFound('Order');

  const from = order.status;
  if (!canMove(from, to, user.role)) {
    throw conflict(`Cannot change status from "${from}" to "${to}"`, { from, to });
  }
  if (NEEDS_DELIVERY_PERSON.includes(to) && !order.deliveryPersonId) {
    throw conflict(`Assign a delivery person before marking the order "${to}"`);
  }

  const entry = { status: to, at: new Date(), by: byLabel(user), byUserId: user._id };
  if (note) entry.note = note;
  const set = { status: to };
  if (to === 'Rejected' || to === 'Cancelled') set.deliveryPersonId = null;
  if (to === 'Delivered' && order.paymentMethod === 'COD') set.paymentStatus = 'paid'; // cash collected
  if (order.cancelRequest?.status === 'pending') {
    // Answered by what happens to the order.
    if (to === 'Cancelled') set['cancelRequest.status'] = 'approved';
    if (to === 'Picked Up') Object.assign(set, { 'cancelRequest.status': 'declined', 'cancelRequest.note': 'The order had already left the store.' });
  }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: from },
    { $set: set, $push: { history: entry } },
    { returnDocument: 'after' },
  );
  if (!updated) throw conflict('The order was changed by someone else. Reload and try again.');
  if (to === 'Rejected' || to === 'Cancelled') await giveBack(updated.stockTaken);
  if (to === 'Delivered') await rewardReferrer(updated).catch((err) => console.error('Referral reward failed:', err));
  // Tell the customer's phone (in the background: the response doesn't wait for Firebase).
  notifyOrderStatus(updated, user.role === 'delivery' ? user.name : null);
  await orderMoved(updated, order.deliveryPersonId);
  return updated;
};

// The customer asks to cancel an order the store is already working on. Once per order.
export const requestCancel = async (order, reason) => {
  if (!CANCEL_ON_REQUEST.includes(order.status)) throw conflict(`This order is ${order.status} and can't be cancelled now. Please call the store.`, { status: order.status });
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: CANCEL_ON_REQUEST }, cancelRequest: null },
    { $set: { cancelRequest: { status: 'pending', reason, at: new Date() } } },
    { returnDocument: 'after' },
  );
  if (!updated) throw conflict('You have already asked to cancel this order.');
  await cancelAsked(updated);
  return updated;
};

// The store says no to a cancel request; the order goes on.
export const declineCancel = async (orderId, note) => {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, 'cancelRequest.status': 'pending' },
    { $set: { 'cancelRequest.status': 'declined', 'cancelRequest.note': note } },
    { returnDocument: 'after' },
  );
  if (!order) throw (await Order.exists({ _id: orderId })) ? conflict('There is no open cancel request for this order') : notFound('Order');
  pushToUser(order.customerId, { title: 'Order not cancelled', body: `Your order #${order._id} could not be cancelled: ${note}`, data: { type: 'order', orderId: order._id } });
  await cancelAsked(order, 'declined');
  return order;
};

// The admin has sent the money back (from the Razorpay dashboard) for an online order that was not delivered.
export const markRefunded = async (orderId) => {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentMethod: 'Online', paymentStatus: 'paid', status: { $in: ['Cancelled', 'Rejected'] } },
    { $set: { paymentStatus: 'refunded' } },
    { returnDocument: 'after' },
  );
  if (!order) throw (await Order.exists({ _id: orderId })) ? conflict('Only a cancelled or rejected order that was paid online can be marked as refunded') : notFound('Order');
  pushToUser(order.customerId, { title: 'Refund sent', body: `₹${order.total} for your order #${order._id} has been refunded. Banks can take 5 to 7 working days.`, data: { type: 'order', orderId: order._id } });
  return order;
};

// Assigns (or changes, or clears with null) the delivery person of an open order.
export const assignDelivery = async (orderId, deliveryPersonId) => {
  const order = await Order.findById(orderId);
  if (!order) throw notFound('Order');
  if (CLOSED_STATUSES.includes(order.status)) throw conflict(`Order is ${order.status}; it can't be reassigned`);
  if (deliveryPersonId === null && NEEDS_DELIVERY_PERSON.includes(order.status)) {
    throw conflict('This order is already with a delivery person; assign someone else instead of removing');
  }
  if (deliveryPersonId) {
    const person = await User.findOne({ _id: deliveryPersonId, role: 'delivery' });
    if (!person) throw notFound('Delivery person');
    if (!person.active) throw conflict(`${person.name} is inactive`);
  }
  const before = order.deliveryPersonId;
  order.deliveryPersonId = deliveryPersonId;
  await order.save();
  await orderAssigned(order, before);
  return order;
};

// Prices a cart from the database (never trust prices sent by the app).
// items: [{ productId, qty, size? }] · combos: [{ comboId, qty, picks: [{ productId, size? }] }] (combo offers) ·
// couponCode + user: a coupon and the customer using it · enforceStoreRules: store open + payment method on + minimum order +
// last order time + delivery radius (off for admin phone orders) · address: the delivery address; its distance
// from the shop decides the delivery charge, minimum order and rider payout · paymentMethod: COD | Online.
// Returns { lines, subtotal, deliveryCharge, surcharges, couponCode, discount, referrerId, distanceKm, riderPayout, total } in rupees.
export const priceCart = async (items, { enforceStoreRules = true, address = null, paymentMethod = 'COD', combos = [], couponCode = '', user = null } = {}) => {
  const settings = await getSettings();
  if (enforceStoreRules && !settings.isOpen) throw conflict('The store is closed right now. Please order later.');
  if (enforceStoreRules) {
    const { cod, online } = settings.enabledPaymentMethods;
    if (paymentMethod === 'COD' && !cod) throw conflict('Cash on Delivery is not available right now. Please pay online.');
    if (paymentMethod === 'Online' && !online) throw conflict('Online payment is not available right now. Please choose Cash on Delivery.');
    const range = deliveryRangeCheck(settings, address);
    if (range && range.distanceKm === null) {
      throw badRequest(`We deliver within ${range.radiusKm} km of the shop. Set your address location with "Use my current location" so we can check the distance.`);
    }
    if (range && !range.ok) {
      throw badRequest(`Sorry, we deliver only within ${range.radiusKm} km of the shop. This address is ${range.distanceKm} km away.`, { distanceKm: range.distanceKm, radiusKm: range.radiusKm });
    }
  }

  const offers = combos.length ? await liveCombos() : [];
  const ids = [...new Set([...items, ...combos.flatMap((c) => c.picks)].map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } });
  const categories = await Category.find({ _id: { $in: products.map((p) => p.categoryId).filter(Boolean) } });
  const activeCats = new Set(categories.filter((c) => c.active).map((c) => c._id));
  const hiddenVendors = new Set(await hiddenVendorIds());

  const vendorIds = [...new Set(products.map((p) => p.vendorId).filter(Boolean))];
  const vendors = vendorIds.length ? await User.find({ _id: { $in: vendorIds } }, { commissionPercent: 1 }) : [];

  // One line per product and size.
  const wanted = new Map();
  for (const i of items) {
    const size = (i.size || '').trim();
    const key = `${i.productId}|${size}`;
    wanted.set(key, { productId: i.productId, size, qty: (wanted.get(key)?.qty || 0) + i.qty });
  }

  const lines = [];
  const problems = [];
  let allDeliveryIncluded = true;
  // The order line of a product in a size, or null after noting why it can't be ordered.
  const lineFor = (productId, size, qty) => {
    const problem = (message) => (problems.push({ productId, message }), null);
    const p = products.find((x) => x._id === productId);
    if (!p || !p.active || (p.categoryId && !activeCats.has(p.categoryId)) || (p.vendorId && hiddenVendors.has(p.vendorId))) return problem('Not sold any more');
    if (!p.available) return problem(`${p.name} is out of stock`);
    const option = p.sizes.find((s) => s.name === size);
    if (p.sizes.length && !size) return problem(`Choose a size for ${p.name}. If you can't see sizes, update the app.`);
    if (size && !option) return problem(`${p.name} is not sold in size ${size} any more`);
    if (option && !option.available) return problem(`${p.name} (${size}) is out of stock`);
    if (!p.deliveryIncluded) allDeliveryIncluded = false;
    return { productId, name: size ? `${p.name} (${size})` : p.name, size, price: option?.price ?? p.price, qty, vendorId: p.vendorId || null };
  };
  for (const { productId, size, qty } of wanted.values()) {
    const line = lineFor(productId, size, qty);
    if (line) lines.push(line);
  }
  for (const { comboId, qty, picks } of combos) {
    const offer = offers.find((o) => o._id === comboId);
    if (!offer) {
      problems.push({ comboId, message: 'This combo offer has ended' });
      continue;
    }
    if (picks.length !== offer.pickCount || new Set(picks.map((x) => x.productId)).size !== picks.length || picks.some((x) => !offer.productIds.includes(x.productId))) {
      problems.push({ comboId, message: `Pick ${offer.pickCount} different items for ${offer.title}` });
      continue;
    }
    const picked = picks.map((x) => lineFor(x.productId, (x.size || '').trim(), qty));
    if (picked.includes(null)) continue;
    const shares = splitPrice(offer.price, picked.map((l) => l.price));
    picked.forEach((l, i) => lines.push({ ...l, price: shares[i], comboName: offer.title }));
  }
  for (const l of lines) {
    l.commissionPercent = l.vendorId ? rateFor(vendors.find((v) => v._id === l.vendorId), settings) : 0;
    l.commission = commissionOn(l.price * l.qty, l.commissionPercent);
  }
  problems.push(...stockProblems(lines, products));
  if (problems.length) {
    // One problem: say exactly what it is, since the apps show only the message.
    throw conflict(problems.length === 1 ? problems[0].message : 'Some items in the cart are not available', problems);
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const km = distanceFromShop(settings, address);
  if (enforceStoreRules) {
    const { minOrder, cutoffTime } = minimumOrder(settings, km);
    const forDistance = settings.minOrderSlabs.length && km !== null ? ` for your distance (${km.toFixed(1)} km)` : '';
    if (subtotal < minOrder) throw badRequest(`Minimum order value is ₹${minOrder}${forDistance}`);
    if (cutoffTime && storeClock() > cutoffTime) throw conflict(`Orders${forDistance} are accepted only until ${time12(cutoffTime)}.`);
  }
  // Nothing is added when prices include delivery: for the whole store, or for every product in this cart.
  const included = settings.deliveryChargeMode === 'included' || allDeliveryIncluded;
  const free = included || (settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove);
  const deliveryCharge = free ? 0 : deliveryFee(settings, km, paymentMethod);
  const surcharges = extraCharges(settings, paymentMethod);
  const coupon = couponCode && user ? await applyCoupon(couponCode, user, subtotal) : null;
  const discount = coupon?.discount || 0;
  return {
    lines,
    subtotal,
    deliveryCharge,
    surcharges,
    couponCode: coupon?.code || '',
    discount,
    referrerId: coupon?.referrerId || null,
    distanceKm: km === null ? null : Math.round(km * 100) / 100,
    riderPayout: riderPayout(settings, km),
    total: subtotal - discount + deliveryCharge + surcharges.reduce((s, x) => s + x.amount, 0),
  };
};

// Builds a Cash on Delivery order.
// customer: { id?, name, phone } · address: Order address fields (line or house) · createdBy: { label: 'Customer', userId }
export const buildOrder = async ({ items, combos, couponCode, user, customer, address, notes, createdBy, enforceStoreRules = true }) => {
  const { lines, ...amounts } = await priceCart(items, { enforceStoreRules, address, combos, couponCode, user });
  const now = new Date();
  const stockTaken = await takeStock(lines);

  const doc = {
    customerId: customer.id || null,
    customerName: customer.name,
    phone: customer.phone,
    address: { ...address, line: addressLine(address) },
    notes: notes || '',
    items: lines,
    ...amounts,
    stockTaken,
    paymentMethod: 'COD',
    paymentStatus: 'pending',
    status: 'Placed',
    deliveryPersonId: null,
    createdAt: now,
    history: [{ status: 'Placed', at: now, by: createdBy.label, byUserId: createdBy.userId || null }],
  };
  try {
    const order = await Order.create({ _id: await nextOrderId(), ...doc });
    await orderPlaced(order);
    return order;
  } catch (err) {
    await giveBack(stockTaken);
    throw err;
  }
};

// Online payment, step 1: price the cart, open a Razorpay order for that amount and remember the cart.
// Returns the Checkout; the app opens Razorpay with checkout.razorpayOrderId and checkout.amount.
export const startOnlineCheckout = async ({ items, combos, couponCode, user, customer, address, notes }) => {
  const { lines, ...amounts } = await priceCart(items, { address, paymentMethod: 'Online', combos, couponCode, user });
  const amount = Math.round(amounts.total * 100);
  if (amount < 100) throw badRequest('There is nothing to pay online for this order. Please choose Cash on Delivery.');
  const _id = newId('co');
  const rzpOrder = await gateway.createOrder({ amount, receipt: _id, notes: { checkoutId: _id, customerId: customer.id } });
  if (rzpOrder.amount !== amount) throw conflict('Payment amount mismatch. Please try again.');
  return Checkout.create({
    _id,
    customerId: customer.id,
    customerName: customer.name,
    phone: customer.phone,
    address: { ...address, line: addressLine(address) },
    notes: notes || '',
    items: lines,
    ...amounts,
    amount,
    razorpayOrderId: rzpOrder.id,
  });
};

// Online payment, step 2: the payment is confirmed (verified signature or payment.captured webhook), so place the order.
// Safe to call any number of times, also at the same time: the order is created once, with one order number.
export const placePaidCheckout = async (checkout, paymentId, by = 'Customer') => {
  const now = new Date();
  let c = await Checkout.findOneAndUpdate(
    { _id: checkout._id },
    { $set: { status: 'paid', razorpayPaymentId: checkout.razorpayPaymentId || paymentId, failureReason: '' } },
    { returnDocument: 'after' },
  );
  if (!c.orderId) {
    const id = await nextOrderId();
    c = (await Checkout.findOneAndUpdate({ _id: c._id, orderId: null }, { $set: { orderId: id } }, { returnDocument: 'after' })) || (await Checkout.findById(c._id));
  }
  const existing = await Order.findById(c.orderId);
  if (existing) return existing;
  try {
    const order = await Order.create({
      _id: c.orderId,
      customerId: c.customerId,
      customerName: c.customerName,
      phone: c.phone,
      address: c.address,
      notes: c.notes,
      items: c.items,
      subtotal: c.subtotal,
      deliveryCharge: c.deliveryCharge,
      surcharges: c.surcharges,
      couponCode: c.couponCode,
      discount: c.discount,
      referrerId: c.referrerId,
      distanceKm: c.distanceKm,
      riderPayout: c.riderPayout,
      total: c.total,
      paymentMethod: 'Online',
      paymentStatus: 'paid',
      razorpayOrderId: c.razorpayOrderId,
      razorpayPaymentId: c.razorpayPaymentId,
      paidAt: now,
      status: 'Placed',
      deliveryPersonId: null,
      createdAt: now,
      history: [{ status: 'Placed', at: now, by, byUserId: by === 'Customer' ? c.customerId : null, note: `Paid online (${c.razorpayPaymentId})` }],
    });
    // Only the call that created the order gets here, so the stock is taken once.
    order.stockTaken = await takeStock(c.items, { force: true });
    if (order.stockTaken.length) await Order.updateOne({ _id: order._id }, { $set: { stockTaken: order.stockTaken } });
    await orderPlaced(order);
    return order;
  } catch (err) {
    if (err?.code === 11000) {
      const again = await Order.findById(c.orderId);
      if (again) return again;
    }
    throw err;
  }
};

// A failed attempt (webhook payment.failed, or the app reporting an error). The customer can retry the
// same Razorpay order, so a later success still places the order.
export const markCheckoutFailed = (razorpayOrderId, reason) =>
  Checkout.updateOne({ razorpayOrderId, status: 'created' }, { $set: { status: 'failed', failureReason: (reason || '').slice(0, 300) } });
