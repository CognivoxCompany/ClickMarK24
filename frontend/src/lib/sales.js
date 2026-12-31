// Money and product sales worked out from the orders already loaded in the admin panel.

const STOPPED = ['Cancelled', 'Rejected'];
const DAY = 24 * 60 * 60 * 1000;

export const isStopped = (o) => STOPPED.includes(o.status);
const stepAt = (o, status) => o.history?.findLast((h) => h.status === status)?.at;
// When and why an order was cancelled or rejected: { at, by, note }.
export const stopStep = (o) => o.history?.findLast((h) => STOPPED.includes(h.status)) || { at: o.updatedAt || o.createdAt, by: '', note: '' };

// When the store received the money of an order, or null: cash on delivery, online payments when paid (unless stopped or refunded).
export const receivedAt = (o) => {
  if (isStopped(o)) return null;
  if (o.paymentMethod === 'Online') return o.paymentStatus === 'paid' ? new Date(o.paidAt || o.createdAt) : null;
  return o.status === 'Delivered' ? new Date(stepAt(o, 'Delivered') || o.createdAt) : null;
};

export const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysAgo = (n) => new Date(startOfDay().getTime() - n * DAY);

// Orders whose money came in from `from` up to and including the day `to` (Dates or null), newest first.
export const receivedBetween = (orders, from, to) => {
  const end = to ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1) : null;
  return orders
    .map((order) => ({ order, at: receivedAt(order) }))
    .filter(({ at }) => at && (!from || at >= from) && (!end || at < end))
    .sort((a, b) => b.at - a.at);
};

export const totalsOf = (received) => {
  const sum = (list, f) => list.reduce((s, x) => s + f(x.order), 0);
  const online = received.filter((r) => r.order.paymentMethod === 'Online');
  const cash = received.filter((r) => r.order.paymentMethod !== 'Online');
  return {
    count: received.length,
    total: sum(received, (o) => o.total),
    products: sum(received, (o) => o.subtotal - (o.discount || 0)), // without delivery and extra charges
    online: sum(online, (o) => o.total),
    onlineCount: online.length,
    cash: sum(cash, (o) => o.total),
    cashCount: cash.length,
  };
};

// Per product: { id, name, qty, orders, revenue }, best first. Products with no sales are included with zeros.
export const productSales = (received, products) => {
  const rows = new Map(products.map((p) => [p.id, { id: p.id, name: p.name, product: p, qty: 0, orders: 0, revenue: 0 }]));
  received.forEach(({ order }) => {
    const seen = new Set();
    order.items.forEach((i) => {
      const row = rows.get(i.productId) || { id: i.productId, name: i.name, product: null, qty: 0, orders: 0, revenue: 0 };
      row.qty += i.qty;
      row.revenue += i.qty * i.price;
      if (!seen.has(i.productId)) row.orders += 1;
      seen.add(i.productId);
      rows.set(i.productId, row);
    });
  });
  return [...rows.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || a.name.localeCompare(b.name));
};

// [{ label, revenue, orders }] for the last n months, oldest first.
export const revenueByMonth = (orders, n = 12) => {
  const now = new Date();
  const months = Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-GB', { month: 'short' }), title: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), revenue: 0, orders: 0 };
  });
  const byKey = new Map(months.map((m) => [m.key, m]));
  receivedBetween(orders).forEach(({ order, at }) => {
    const m = byKey.get(`${at.getFullYear()}-${at.getMonth()}`);
    if (!m) return;
    m.revenue += order.total;
    m.orders += 1;
  });
  return months;
};

export const ordersByWeekday = (orders) => {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => ({ label, orders: 0 }));
  orders.forEach((o) => (days[(new Date(o.createdAt).getDay() + 6) % 7].orders += 1));
  return days;
};

// Saves rows as a CSV file that Excel opens. A leading = + - @ is quoted so a customer's text can't run as a formula.
export const downloadCsv = (name, rows) => {
  const cell = (v) => {
    const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v ?? '');
    return `"${s.replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
