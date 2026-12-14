export const ORDER_STATUSES = [
  'Placed',
  'Accepted',
  'Preparing',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Rejected',
  'Cancelled',
];

// Which status the admin can move an order to next.
export const NEXT_STATUS = {
  Placed: ['Accepted', 'Rejected'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Picked Up', 'Cancelled'],
  'Picked Up': ['Out for Delivery'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Rejected: [],
  Cancelled: [],
};

export const ACTIVE_STATUSES = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery'];

export const STATUS_STYLES = {
  Placed: 'bg-violet-100 text-violet-700 ring-violet-200',
  Accepted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Preparing: 'bg-amber-100 text-amber-700 ring-amber-200',
  'Picked Up': 'bg-indigo-100 text-indigo-700 ring-indigo-200',
  'Out for Delivery': 'bg-blue-100 text-blue-700 ring-blue-200',
  Delivered: 'bg-green-100 text-green-700 ring-green-200',
  Rejected: 'bg-rose-100 text-rose-700 ring-rose-200',
  Cancelled: 'bg-slate-200 text-slate-700 ring-slate-300',
  New: 'bg-amber-100 text-amber-800 ring-amber-200',
  Contacted: 'bg-sky-100 text-sky-800 ring-sky-200',
  Closed: 'bg-slate-200 text-slate-700 ring-slate-300',
};

// What the admin sees for each order status ("Placed" is shown as "Pending").
export const STATUS_LABEL = { Placed: 'Pending' };
export const statusLabel = (s) => STATUS_LABEL[s] || s;

export const ENQUIRY_STATUSES = ['New', 'Contacted', 'Closed'];

// Payment of an order. paymentMethod: COD | Online (Razorpay). paymentStatus: pending | paid | failed | refunded.
// COD orders are "pending" until delivered (cash collected). Older orders without paymentStatus count as pending.
export const isPrepaid = (o) => o?.paymentMethod === 'Online';
export const paymentMethodLabel = (o) => (isPrepaid(o) ? 'Online' : 'COD');
export const paymentStatusOf = (o) => o?.paymentStatus || (o?.paymentMethod !== 'Online' && o?.status === 'Delivered' ? 'paid' : 'pending');
export const PAYMENT_STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-800 ring-amber-200',
  paid: 'bg-green-100 text-green-700 ring-green-200',
  failed: 'bg-rose-100 text-rose-700 ring-rose-200',
  refunded: 'bg-sky-100 text-sky-800 ring-sky-200',
};
export const paymentStatusLabel = (o) => {
  const s = paymentStatusOf(o);
  if (s === 'pending' && !isPrepaid(o)) return 'To collect';
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// A paid online order that was cancelled/rejected needs a refund from the Razorpay dashboard.
export const needsRefund = (o) => isPrepaid(o) && paymentStatusOf(o) === 'paid' && ['Cancelled', 'Rejected'].includes(o.status);
