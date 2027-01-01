import { addDays } from '../lib/time.js';
import { env } from '../config/env.js';
import { pushToUser } from '../lib/push.js';
import { round2 } from '../lib/commission.js';
import { Notification } from '../models/Notification.js';
import { Product } from '../models/Product.js';

// Notices for riders and vendors: listed under the bell of the delivery pages and the vendor app, and pushed
// to the vendor's phone. (Customers get order updates from lib/push.js.)
// Nothing here throws: a failed notice must not fail the order.

const KEEP_DAYS = 60;
export const LOW_STOCK_AT = 3; // same as the admin's Inventory page

const quietly = async (work) => {
  try {
    await work();
  } catch (err) {
    if (!env.isTest) console.error('Notice failed:', err?.message || err);
  }
};

const write = async (userId, { title, message, type = 'order', orderId, productId }) => {
  const n = await Notification.create({ userId, title, message, type, orderId, productId, removeAt: addDays(new Date(), KEEP_DAYS) });
  // In the background: nobody waits for Firebase.
  pushToUser(userId, { title, body: message, data: { type, notificationId: n._id, ...(orderId ? { orderId } : {}), ...(productId ? { productId } : {}) } });
};

export const noticeTo = (userId, notice) => quietly(() => (userId ? write(userId, notice) : null));

// One notice per vendor in the order. text({ items, amount, payable }) → { title, message }
const eachVendor = async (order, text) => {
  for (const vendorId of order.vendorIds || []) {
    const mine = order.items.filter((i) => i.vendorId === vendorId);
    const amount = round2(mine.reduce((s, i) => s + i.price * i.qty, 0));
    const payable = round2(amount - mine.reduce((s, i) => s + (i.commission || 0), 0));
    await write(vendorId, { ...text({ items: mine.map((i) => `${i.qty} × ${i.name}`).join(', ').slice(0, 300), amount, payable }), orderId: order._id });
  }
};

const LOW = (p) => (p.stock > 0 ? { title: 'Low stock', message: `Only ${p.stock} of ${p.name} left.` } : { title: 'Out of stock', message: `${p.name} is sold out. Add stock to sell it again.` });

export const orderPlaced = (order) =>
  quietly(async () => {
    if (!order.vendorIds?.length) return;
    await eachVendor(order, ({ items, amount }) => ({ title: `New order #${order._id}`, message: `${items} · ₹${amount}` }));
    // Counted products this order took to "low" or to nothing.
    const taken = new Map((order.stockTaken || []).map((t) => [t.productId, t.qty]));
    const products = taken.size ? await Product.find({ _id: { $in: [...taken.keys()] }, vendorId: { $ne: null }, stock: { $lte: LOW_STOCK_AT } }) : [];
    for (const p of products) {
      if (p.stock > 0 && p.stock + taken.get(p._id) <= LOW_STOCK_AT) continue; // was low already
      await write(p.vendorId, { ...LOW(p), type: 'product', productId: p._id });
    }
  });

// riderId: who had the order before the change (a cancelled order has no rider any more).
export const orderMoved = (order, riderId) =>
  quietly(async () => {
    const id = `#${order._id}`;
    if (order.status === 'Cancelled' || order.status === 'Rejected') {
      if (riderId) await write(riderId, { title: `Order ${id} cancelled`, message: "Don't pick up or deliver this order." }); // no orderId: it is not theirs to open any more
      await eachVendor(order, ({ items }) => ({ title: `Order ${id} cancelled`, message: `Don't prepare: ${items}` }));
    }
    if (order.status === 'Delivered') await eachVendor(order, ({ payable }) => ({ title: `Order ${id} delivered`, message: `You earn ₹${payable}.` }));
  });

export const orderAssigned = (order, before) =>
  quietly(async () => {
    const now = order.deliveryPersonId;
    if (now === before) return;
    const id = `#${order._id}`;
    if (before) await write(before, { title: `Order ${id} taken back`, message: 'The store gave this order to someone else.' });
    if (now) {
      const pay = order.paymentMethod === 'Online' ? 'Paid online' : `Collect ₹${order.total}`;
      const n = order.items.reduce((s, i) => s + i.qty, 0);
      await write(now, { title: `New order ${id}`, message: `${n} ${n === 1 ? 'item' : 'items'} · ${pay}`, orderId: order._id });
    }
  });

// answer: null = the customer just asked; 'declined' = the order goes on. (Approved = the order is cancelled.)
export const cancelAsked = (order, answer = null) =>
  quietly(async () => {
    const id = `#${order._id}`;
    const text = answer
      ? { title: `Order ${id} goes on`, message: 'The store did not cancel it. Carry on as before.' }
      : { title: `Wait: order ${id} may be cancelled`, message: 'The customer asked to cancel. Wait for the store to decide.' };
    if (order.deliveryPersonId) await write(order.deliveryPersonId, { ...text, orderId: order._id });
    await eachVendor(order, () => text);
  });
