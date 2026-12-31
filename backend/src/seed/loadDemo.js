import * as demo from './demoData.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Enquiry } from '../models/Enquiry.js';
import { Settings } from '../models/Settings.js';
import { Banner } from '../models/Banner.js';
import { ComboOffer } from '../models/ComboOffer.js';
import { Coupon } from '../models/Coupon.js';
import { Notification } from '../models/Notification.js';
import { Review } from '../models/Review.js';
import { SupportMessage } from '../models/SupportMessage.js';
import { Counter, setOrderCounter } from '../models/Counter.js';

const withId = ({ id, ...rest }) => ({ _id: id, ...rest });

// Wipes the Click Mart 24 collections and loads the same demo data the admin panel uses.
// adminEmail: the email your admin will sign in with on Firebase (linked on first sign-in).
export const loadDemoData = async ({ adminEmail = process.env.SEED_ADMIN_EMAIL || demo.DEMO_ADMIN.email } = {}) => {
  await Promise.all([User, Category, Product, Order, Enquiry, Settings, Counter, Banner, ComboOffer, Coupon, SupportMessage, Review, Notification].map((m) => m.deleteMany({})));

  await User.create({
    _id: 'adm-1',
    role: 'admin',
    name: demo.adminProfile.name,
    email: adminEmail,
    phone: demo.adminProfile.phone,
    title: demo.adminProfile.role,
  });
  await User.insertMany(demo.customers.map((c) => ({ ...withId(c), role: 'customer', addresses: c.addresses.map((a, i) => ({ ...withId(a), isDefault: i === 0 })) })));
  await User.insertMany(demo.deliveryStaff.map((d) => ({ ...withId(d), role: 'delivery' })));
  await User.insertMany(demo.vendors.map((v) => ({ ...withId(v), role: 'vendor' })));
  await Category.insertMany(demo.categories.map(withId));
  await Product.insertMany(demo.products.map(withId));
  await Order.insertMany(demo.orders.map(withId));
  await Enquiry.insertMany(demo.enquiries.map(withId));
  await Settings.create({ _id: 'store', ...demo.storeSettings });

  const maxNo = demo.orders.reduce((m, o) => Math.max(m, Number(o.id.replace(/\D/g, '')) || 0), 24000);
  await setOrderCounter(maxNo);

  return {
    admins: 1,
    customers: demo.customers.length,
    deliveryStaff: demo.deliveryStaff.length,
    vendors: demo.vendors.length,
    categories: demo.categories.length,
    products: demo.products.length,
    orders: demo.orders.length,
    enquiries: demo.enquiries.length,
  };
};
