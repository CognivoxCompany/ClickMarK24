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
