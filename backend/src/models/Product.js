import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

const productSchema = new mongoose.Schema(
  {
    _id: stringId('p'),
    name: { type: String, required: true, trim: true },
    categoryId: { type: String, ref: 'Category', default: null, index: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: null, min: 0 }, // printed price; the app shows it struck through when higher than price
    tag: { type: String, default: '', trim: true }, // badge such as "Bestseller" or "New Arrival"
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    available: { type: Boolean, default: true }, // In Stock / Out of Stock
    active: { type: Boolean, default: true }, // enabled / disabled (hidden from customers)
    // Vendor (User with role "vendor") selling this product; null = Click Mart 24's own product.
    vendorId: { type: String, ref: 'User', default: null, index: true },
    // An admin switched this vendor product off: the vendor can't switch it back on.
    disabledByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON },
);

productSchema.index({ name: 'text' });

export const Product = mongoose.model('Product', productSchema);
