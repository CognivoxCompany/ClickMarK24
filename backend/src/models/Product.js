import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

const productSchema = new mongoose.Schema(
  {
    _id: stringId('p'),
    name: { type: String, required: true, trim: true },
    categoryId: { type: String, ref: 'Category', default: null, index: true },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    available: { type: Boolean, default: true }, // In Stock / Out of Stock
    active: { type: Boolean, default: true }, // enabled / disabled (hidden from customers)
  },
  { timestamps: true, toJSON },
);

productSchema.index({ name: 'text' });

export const Product = mongoose.model('Product', productSchema);
