import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

// A picture in the home-screen slider of the customer app.
const bannerSchema = new mongoose.Schema(
  {
    _id: stringId('b'),
    image: { type: String, required: true },
    displayOrder: { type: Number, default: 0 }, // lowest first
    active: { type: Boolean, default: true },
    categoryId: { type: String, default: null }, // tapping opens this category; null = nothing to open
  },
  { timestamps: true, toJSON },
);

export const Banner = mongoose.model('Banner', bannerSchema);
