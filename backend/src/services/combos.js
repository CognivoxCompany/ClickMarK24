import { storeDayKey } from '../lib/time.js';
import { ComboOffer } from '../models/ComboOffer.js';

export const liveCombos = () => {
  const today = storeDayKey(new Date());
  return ComboOffer.find({ active: true, startDate: { $lte: today }, endDate: { $gte: today } }).sort({ createdAt: -1 });
};

// Splits a combo's price over the picked products in proportion to their own prices, in whole rupees that add
// up exactly. So each pick is a normal order line: stock, vendor sales and commission work as for any product.
export const splitPrice = (total, prices) => {
  const sum = prices.reduce((a, b) => a + b, 0);
  const shares = prices.map((p) => Math.floor(sum ? (total * p) / sum : total / prices.length));
  let left = total - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % shares.length, left--) shares[i] += 1;
  return shares;
};
