import { ApiError, badRequest } from '../lib/errors.js';
import { addDays, storeDayKey } from '../lib/time.js';
import { pushToUser } from '../lib/push.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { getSettings } from '../models/Settings.js';
import { newId } from '../models/plugins.js';
import { User } from '../models/User.js';

// Coupons, the birthday coupon and "refer a friend".
//  - Coupon:   made by an admin, once per customer. A cancelled or rejected order gives the use back.
//  - BIRTHDAY: on the customer's birthday, once a year (Settings → birthday offer).
//  - Referral: every customer has a code; a friend uses it on their first order, and when that order is
//    delivered the code's owner gets a one-time coupon (Settings → refer a friend).

export const BIRTHDAY = 'BIRTHDAY';
const REWARD_DAYS = 30; // a referral reward coupon is valid this long

export const cleanCode = (s) => String(s || '').toUpperCase().replace(/\s/g, '');

const DEAD = { $nin: ['Cancelled', 'Rejected'] };
const used = (userId, couponCode, since) => Order.exists({ customerId: userId, couponCode, status: DEAD, ...(since ? { createdAt: { $gte: since } } : {}) });

export const isBirthday = (birthDate, today = storeDayKey(new Date())) => {
  if (!birthDate) return false;
  const day = birthDate.slice(5);
  if (day === today.slice(5)) return true;
  // Born on 29 February: 28 February in other years.
  const y = Number(today.slice(0, 4));
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return day === '02-29' && !leap && today.slice(5) === '02-28';
};

const birthdayCoupon = (settings) => ({
  code: BIRTHDAY,
  title: 'Happy Birthday!',
  discountType: 'flat',
  discountValue: settings.birthdayCouponAmount,
  minimumOrder: 0,
  expiryDate: storeDayKey(new Date()),
});

const birthdayUsed = (userId) => used(userId, BIRTHDAY, addDays(new Date(), -300));

const isFirstOrder = async (user) => !(await Order.exists({ $or: [{ customerId: user._id }, ...(user.phone ? [{ phone: user.phone }] : [])], status: DEAD }));

export const discountOf = (coupon, subtotal) =>
  Math.min(subtotal, coupon.discountType === 'percentage' ? Math.round((subtotal * coupon.discountValue) / 100) : coupon.discountValue);

// Checks a code for this customer and cart value. Returns { code, title, discount, minimumOrder, ..., referrerId }.
export const applyCoupon = async (rawCode, user, subtotal) => {
  const code = cleanCode(rawCode);
  const settings = await getSettings();
  let coupon;
  let referrerId = null;

  if (code === BIRTHDAY) {
    if (!settings.isBirthdayOfferEnabled || !settings.birthdayCouponAmount) throw badRequest('The birthday offer is not running right now.');
    if (!user.birthDate) throw badRequest('Add your birth date to your profile to use this coupon.');
    if (!isBirthday(user.birthDate)) throw badRequest('This coupon works only on your birthday.');
    if (await birthdayUsed(user._id)) throw badRequest('You have already used your birthday coupon.');
    coupon = birthdayCoupon(settings);
  } else {
    coupon = await Coupon.findOne({ code });
    if (coupon) {
      if (coupon.userId && coupon.userId !== user._id) throw badRequest('This coupon is not valid.');
      if (!coupon.active) throw badRequest('This coupon is not active right now.');
      if (coupon.expiryDate < storeDayKey(new Date())) throw badRequest('This coupon has expired.');
      if (await used(user._id, code)) throw badRequest('You have already used this coupon.');
    } else {
      const owner = code ? await User.findOne({ referralCode: code, role: 'customer', active: true }, { _id: 1 }) : null;
      if (!owner || !settings.isReferralEnabled || !settings.referralRewardFriend) throw badRequest('This coupon is not valid.');
      if (owner._id === user._id) throw badRequest("You can't use your own referral code.");
      if (!(await isFirstOrder(user))) throw badRequest('A referral code works only on your first order.');
      referrerId = owner._id;
      coupon = { code, title: 'Referral discount', discountType: 'flat', discountValue: settings.referralRewardFriend, minimumOrder: 0 };
    }
  }
  if (subtotal < coupon.minimumOrder) throw badRequest(`This coupon needs a minimum order of ₹${coupon.minimumOrder}.`);

  const { title, discountType, discountValue, minimumOrder } = coupon;
  return { code, title, discountType, discountValue, minimumOrder, discount: discountOf(coupon, subtotal), referrerId };
};

// The coupons a customer can still use: everyone's, their own rewards and the birthday one.
export const couponsFor = async (user) => {
  const [coupons, settings, codes] = await Promise.all([
    Coupon.find({ active: true, expiryDate: { $gte: storeDayKey(new Date()) }, userId: { $in: [null, user._id] } }).sort({ createdAt: -1 }),
    getSettings(),
    Order.distinct('couponCode', { customerId: user._id, status: DEAD }),
  ]);
  const list = coupons
    .filter((c) => !codes.includes(c.code))
    .map(({ code, title, discountType, discountValue, minimumOrder, expiryDate }) => ({ code, title, discountType, discountValue, minimumOrder, expiryDate }));
  if (settings.isBirthdayOfferEnabled && settings.birthdayCouponAmount && isBirthday(user.birthDate) && !(await birthdayUsed(user._id))) list.unshift(birthdayCoupon(settings));
  return list;
};

// The customer's own referral code, made the first time it is asked for.
export const referralFor = async (user) => {
  const s = await getSettings();
  if (!s.isReferralEnabled) return { enabled: false };
  let code = user.referralCode;
  for (let i = 0; !code && i < 5; i++) {
    const next = `REF${newId('x').slice(2, 8).toUpperCase()}`;
    try {
      const u = await User.findOneAndUpdate({ _id: user._id, referralCode: null }, { $set: { referralCode: next } }, { returnDocument: 'after' });
      code = u?.referralCode || (await User.findById(user._id, { referralCode: 1 }))?.referralCode;
    } catch (err) {
      if (err?.code !== 11000) throw err; // someone else has this code: try another
    }
  }
  if (!code) throw new ApiError(500, 'Could not make a referral code. Please try again.');
  return { enabled: true, code, friendGets: s.referralRewardFriend, youGet: s.referralRewardReferrer };
};

// Called when an order is delivered. The coupon's id comes from the order, so it is given once.
export const rewardReferrer = async (order) => {
  if (!order.referrerId) return;
  const amount = (await getSettings()).referralRewardReferrer;
  if (!amount) return;
  const code = `REWARD${newId('x').slice(2, 9).toUpperCase()}`;
  try {
    await Coupon.create({
      _id: `cp-ref-${order._id}`,
      title: 'Referral reward',
      code,
      discountType: 'flat',
      discountValue: amount,
      expiryDate: storeDayKey(addDays(new Date(), REWARD_DAYS)),
      userId: order.referrerId,
    });
  } catch (err) {
    if (err?.code === 11000) return;
    throw err;
  }
  pushToUser(order.referrerId, { title: 'Referral reward earned!', body: `Your friend's order was delivered. Use ${code} for ₹${amount} off.`, data: { type: 'coupon', code } });
};
