// Order status flow (docs/screen-list.md):
//   Placed → Accepted → Preparing → Picked Up → Out for Delivery → Delivered
//      └→ Rejected (admin)      └→ Cancelled (admin, before pickup)

export const ORDER_STATUSES = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered', 'Rejected', 'Cancelled'];
export const ACTIVE_STATUSES = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery'];
export const CLOSED_STATUSES = ['Delivered', 'Rejected', 'Cancelled'];

// The customer can cancel a Placed order alone; in these they ask, and an admin decides.
export const CANCEL_ON_REQUEST = ['Accepted', 'Preparing'];

// Same table as frontend/src/lib/constants.js (NEXT_STATUS).
export const ADMIN_NEXT = {
  Placed: ['Accepted', 'Rejected'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Picked Up', 'Cancelled'],
  'Picked Up': ['Out for Delivery'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Rejected: [],
  Cancelled: [],
};

// The delivery person only moves their own order along the last three steps.
export const DELIVERY_NEXT = {
  Preparing: ['Picked Up'],
  'Picked Up': ['Out for Delivery'],
  'Out for Delivery': ['Delivered'],
};

export const canMove = (from, to, role) => {
  const table = role === 'delivery' ? DELIVERY_NEXT : role === 'admin' ? ADMIN_NEXT : {};
  return (table[from] || []).includes(to);
};

// Statuses that need a delivery person before the order can move into them.
export const NEEDS_DELIVERY_PERSON = ['Picked Up', 'Out for Delivery', 'Delivered'];
