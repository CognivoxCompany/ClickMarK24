import mongoose from 'mongoose';
import { stringId, toJSON } from './plugins.js';

// "Pick any N products for one price".
const comboOfferSchema = new mongoose.Schema(
  {
    _id: stringId('cb'),
    title: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 }, // whole rupees for one combo
    pickCount: { type: Number, default: 3, min: 1 },
    productIds: { type: [String], default: [] }, // what the customer picks from
    startDate: { type: String, required: true }, // first and last day, YYYY-MM-DD in the store's timezone
    endDate: { type: String, required: true },
    active: { type: Boolean, default: true },
    image: { type: String, default: '' },
  },
  { timestamps: true, toJSON },
);

export const ComboOffer = mongoose.model('ComboOffer', comboOfferSchema);
