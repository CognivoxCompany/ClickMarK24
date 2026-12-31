import { conflict } from '../lib/errors.js';
import { Product } from '../models/Product.js';

// Stock counts. `stock: null` means the product is not counted and never runs out by itself.
// Counted products: orders take from the count, 0 makes the product "Out of Stock", and a cancelled or
// rejected order puts its pieces back. Every change is a single atomic update of the product.

const counted = { $type: 'number' };

// Pieces per product over all order lines → [{ productId, qty }]
const perProduct = (lines) => {
  const m = new Map();
  for (const l of lines) m.set(l.productId, (m.get(l.productId) || 0) + l.qty);
  return [...m].map(([productId, qty]) => ({ productId, qty }));
};

// Order lines that ask for more than is left → [{ productId, message }]
export const stockProblems = (lines, products) =>
  perProduct(lines).flatMap(({ productId, qty }) => {
    const p = products.find((x) => x._id === productId);
    if (p.stock === null || p.stock === undefined || p.stock >= qty) return [];
    return [{ productId, message: p.stock > 0 ? `Only ${p.stock} of ${p.name} left` : `${p.name} is out of stock` }];
  });

const minus = (qty) => [
  { $set: { stock: { $max: [0, { $subtract: ['$stock', qty] }] }, updatedAt: '$$NOW' } },
  { $set: { available: { $and: ['$available', { $gt: ['$stock', 0] }] } } },
];

// Takes the pieces of an order. Returns what was taken, for giveBack().
// force: take what is left instead of failing (the customer has already paid online).
export const takeStock = async (lines, { force = false } = {}) => {
  const taken = [];
  for (const { productId, qty } of perProduct(lines)) {
    const before = await Product.collection.findOneAndUpdate({ _id: productId, stock: force ? counted : { $gte: qty } }, minus(qty), { returnDocument: 'before' });
    if (before) {
      if (before.stock > 0) taken.push({ productId, qty: Math.min(before.stock, qty) });
      continue;
    }
    // Not counted, or (without force) someone else just bought the last pieces.
    const p = force ? null : await Product.findOne({ _id: productId, stock: counted }, { name: 1, stock: 1 });
    if (p) {
      await giveBack(taken);
      throw conflict(p.stock > 0 ? `Only ${p.stock} of ${p.name} left` : `${p.name} is out of stock`);
    }
  }
  return taken;
};

export const giveBack = async (taken) => {
  for (const { productId, qty } of taken || []) {
    await Product.collection.updateOne({ _id: productId, stock: counted }, [
      { $set: { available: { $or: ['$available', { $lte: ['$stock', 0] }] }, stock: { $add: ['$stock', qty] }, updatedAt: '$$NOW' } },
    ]);
  }
};
