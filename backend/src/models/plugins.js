import { randomUUID } from 'node:crypto';

// Short readable IDs like "cat-3f9a1c2b", matching the frontend's string IDs ("cat-1", "p-4", "u-2").
export const newId = (prefix) => `${prefix}-${randomUUID().replace(/-/g, '').slice(0, 10)}`;

// JSON output: `_id` becomes `id`, `__v` is dropped. Same shape as frontend/src/data/mockData.js.
export const toJSON = {
  virtuals: false,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    return ret;
  },
};

export const stringId = (prefix) => ({ type: String, default: () => newId(prefix) });
