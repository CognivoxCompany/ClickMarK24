import { badRequest, conflict, notFound } from '../lib/errors.js';
import { CLOSED_STATUSES, NEEDS_DELIVERY_PERSON, canMove } from '../lib/orderFlow.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { User } from '../models/User.js';
import { getSettings } from '../models/Settings.js';
import { addressLine } from '../middleware/validate.js';
import { nextOrderId } from '../models/Counter.js';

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

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: from },
    { $set: set, $push: { history: entry } },
    { returnDocument: 'after' },
  );
  if (!updated) throw conflict('The order was changed by someone else. Reload and try again.');
  return updated;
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
  order.deliveryPersonId = deliveryPersonId;
  await order.save();
  return order;
};

// Prices a cart from the database (never trust prices sent by the app) and builds the order.
// items: [{ productId, qty }] · customer: { id?, name, phone } · address: Order address fields (line or house)
// createdBy: { label: 'Customer', userId } · enforceStoreRules: store open + minimum order (off for admin phone orders)
export const buildOrder = async ({ items, customer, address, notes, createdBy, enforceStoreRules = true }) => {
  const settings = await getSettings();
  if (enforceStoreRules && !settings.isOpen) throw conflict('The store is closed right now. Please order later.');

  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } });
  const categories = await Category.find({ _id: { $in: products.map((p) => p.categoryId).filter(Boolean) } });
  const activeCats = new Set(categories.filter((c) => c.active).map((c) => c._id));

  const qtyById = new Map();
  for (const i of items) qtyById.set(i.productId, (qtyById.get(i.productId) || 0) + i.qty);

  const lines = [];
  const problems = [];
  for (const [productId, qty] of qtyById) {
    const p = products.find((x) => x._id === productId);
    if (!p || !p.active || (p.categoryId && !activeCats.has(p.categoryId))) problems.push({ productId, message: 'Not sold any more' });
    else if (!p.available) problems.push({ productId, message: `${p.name} is out of stock` });
    else lines.push({ productId, name: p.name, price: p.price, qty });
  }
  if (problems.length) throw conflict('Some items in the cart are not available', problems);

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  if (enforceStoreRules && settings.minOrderValue && subtotal < settings.minOrderValue) {
    throw badRequest(`Minimum order value is ₹${settings.minOrderValue}`);
  }
  const free = settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove;
  const deliveryCharge = free ? 0 : settings.deliveryCharge;
  const now = new Date();

  return Order.create({
    _id: await nextOrderId(),
    customerId: customer.id || null,
    customerName: customer.name,
    phone: customer.phone,
    address: { ...address, line: addressLine(address) },
    notes: notes || '',
    items: lines,
    subtotal,
    deliveryCharge,
    total: subtotal + deliveryCharge,
    paymentMethod: 'COD',
    status: 'Placed',
    deliveryPersonId: null,
    createdAt: now,
    history: [{ status: 'Placed', at: now, by: createdBy.label, byUserId: createdBy.userId || null }],
  });
};
