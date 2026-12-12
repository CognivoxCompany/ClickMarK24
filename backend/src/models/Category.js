import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

const categorySchema = new mongoose.Schema(
  {
    _id: stringId('cat'),
    name: { type: String, required: true, trim: true },
    emoji: { type: String, default: '' },
    image: { type: String, default: '' },
    description: { type: String, default: '' },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON },
);

export const Category = mongoose.model('Category', categorySchema);
