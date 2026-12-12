import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

export const Counter = mongoose.model('Counter', counterSchema);

// Order numbers: CM24001, CM24002, ... Both steps are atomic, so this is safe with several server instances.
const ORDER_BASE = 24000;
export const nextOrderId = async () => {
  await Counter.updateOne({ _id: 'order' }, { $setOnInsert: { seq: ORDER_BASE } }, { upsert: true });
  const c = await Counter.findOneAndUpdate({ _id: 'order' }, { $inc: { seq: 1 } }, { returnDocument: 'after' });
  return `CM${c.seq}`;
};

export const setOrderCounter = (seq) => Counter.updateOne({ _id: 'order' }, { $set: { seq } }, { upsert: true });
