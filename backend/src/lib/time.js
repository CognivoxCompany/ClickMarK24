import { env } from '../config/env.js';

const DAY = 24 * 60 * 60 * 1000;

// Start of the store's local day (e.g. IST midnight) that contains `date`, as a UTC Date.
export const startOfStoreDay = (date = new Date()) => {
  const offset = env.tzOffsetMinutes * 60 * 1000;
  const local = date.getTime() + offset;
  return new Date(local - (((local % DAY) + DAY) % DAY) - offset);
};

export const addDays = (date, n) => new Date(date.getTime() + n * DAY);

// Store-local YYYY-MM-DD label for a date.
export const storeDayKey = (date) => new Date(date.getTime() + env.tzOffsetMinutes * 60 * 1000).toISOString().slice(0, 10);

// Named ranges used by the Orders "All Dates" filter. Returns { from, to } or null.
export const namedRange = (name) => {
  const today = startOfStoreDay();
  switch (name) {
    case 'today':
      return { from: today, to: addDays(today, 1) };
    case 'yesterday':
      return { from: addDays(today, -1), to: today };
    case '7d':
      return { from: addDays(today, -6), to: addDays(today, 1) };
    case '30d':
      return { from: addDays(today, -29), to: addDays(today, 1) };
    default:
      return null;
  }
};
