import mongoose from 'mongoose';

// A single document (_id "store") holding the store settings.
const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'store' },
    storeName: { type: String, default: 'Click Mart 24' },
    logo: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    // Shop position (from "Use current location" in admin Settings). Delivery distance is measured from here.
    storeLat: { type: Number, default: null },
    storeLng: { type: Number, default: null },
    deliveryRadiusKm: { type: Number, default: 0, min: 0 }, // 0 = deliver anywhere
    minOrderValue: { type: Number, default: 0, min: 0 },
    deliveryCharge: { type: Number, default: 0, min: 0 },
    // excluded = the delivery charge is added at checkout; included = prices already include delivery, nothing is added.
    deliveryChargeMode: { type: String, enum: ['excluded', 'included'], default: 'excluded' },
    commissionPercent: { type: Number, default: 0, min: 0, max: 100 }, // Click Mart 24's cut of vendor sales (a vendor can have its own rate)
    freeDeliveryAbove: { type: Number, default: 0, min: 0 }, // 0 = never free
    openingTime: { type: String, default: '08:00' }, // HH:mm
    closingTime: { type: String, default: '22:00' },
    isOpen: { type: Boolean, default: true }, // manual "Store is Open" switch
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_d, ret) => {
        delete ret._id;
        return ret;
      },
    },
  },
);

export const Settings = mongoose.model('Settings', settingsSchema);

export const getSettings = async () =>
  (await Settings.findById('store')) || (await Settings.create({ _id: 'store' }));
