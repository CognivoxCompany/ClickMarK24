// Demo data: a copy of frontend/src/data/mockData.js (kept in sync by hand) so the backend
// can be deployed without the frontend folder. Used by the seed script and MONGODB_URI=memory.


// Demo admin login (frontend-only mock, will be replaced by Firebase Auth).
export const DEMO_ADMIN = {
  email: 'admin@clickmark24.test',
  password: 'admin123',
  name: 'Admin',
};

// Demo delivery login: any delivery staff email below + this password.
export const DEMO_DELIVERY_PASSWORD = 'delivery123';

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();
const daysAgo = (d) => minutesAgo(d * 24 * 60);

export const categories = [
  { id: 'cat-1', name: 'Chai', emoji: '🍵', image: '/categories/chai.jpg', description: 'All types of chai and tea based beverages.', active: true, sortOrder: 1 },
  { id: 'cat-2', name: 'Tea', emoji: '🫖', image: '/categories/tea.jpg', description: 'Variety of tea options (Black, Green, Herbal etc.).', active: true, sortOrder: 2 },
  { id: 'cat-3', name: 'Coffee', emoji: '☕', image: '/categories/coffee.jpg', description: 'Hot and cold coffee beverages.', active: true, sortOrder: 3 },
  { id: 'cat-4', name: 'Snacks', emoji: '🥪', image: '/categories/snacks.jpg', description: 'Everyday snacks like samosa, kachori, sandwich and more.', active: true, sortOrder: 4 },
  { id: 'cat-5', name: 'Others', emoji: '🍪', image: '/categories/others.jpg', description: 'Other everyday items (beverages, biscuits, etc.).', active: true, sortOrder: 5 },
];

// Added-on dates are spread over the last few weeks (days ago).
export const products = [
  { id: 'p-1', mrp: 25, tag: 'Bestseller', name: 'Masala Chai', categoryId: 'cat-1', price: 20, description: 'Traditional Indian masala chai with aromatic spices.', image: '/products/masala-chai.jpg', available: true, active: true, createdAt: minutesAgo(2 * 60 * 24 - 11 * 60) },
  { id: 'p-2', name: 'Adrak Chai', categoryId: 'cat-1', price: 20, description: 'Ginger chai, fresh and hot.', image: '/products/ginger-tea.jpg', available: true, active: true, createdAt: minutesAgo(5 * 60 * 24 - 11 * 60) },
  { id: 'p-3', mrp: 30, name: 'Elaichi Chai', categoryId: 'cat-1', price: 25, description: 'Rich elaichi flavoured milk tea.', image: '/products/elaichi-chai.jpg', available: true, active: true, createdAt: minutesAgo(9 * 60 * 24 - 11 * 60) },
  { id: 'p-4', tag: 'New Arrival', name: 'Kulhad Chai', categoryId: 'cat-1', price: 30, description: 'Masala chai served in a clay cup.', image: '', available: true, active: true, createdAt: minutesAgo(14 * 60 * 24 - 11 * 60) },
  { id: 'p-5', name: 'Green Tea', categoryId: 'cat-2', price: 30, description: 'Healthy and refreshing green tea.', image: '/products/green-tea.jpg', available: true, active: true, createdAt: minutesAgo(7 * 60 * 24 - 11 * 60) },
  { id: 'p-6', name: 'Lemon Tea', categoryId: 'cat-2', price: 25, description: 'Black tea with lemon and honey.', image: '', available: true, active: true, createdAt: minutesAgo(20 * 60 * 24 - 11 * 60) },
  { id: 'p-7', name: 'Strong Coffee', categoryId: 'cat-3', price: 40, description: 'Premium strong black coffee.', image: '/products/strong-coffee.jpg', available: true, active: true, createdAt: minutesAgo(25 * 60 * 24 - 11 * 60) },
  { id: 'p-8', mrp: 90, tag: 'Bestseller', name: 'Cold Coffee', categoryId: 'cat-3', price: 80, description: 'Chilled and refreshing coffee.', image: '/products/cold-coffee.jpg', available: true, active: true, createdAt: minutesAgo(28 * 60 * 24 - 11 * 60) },
  { id: 'p-9', mrp: 35, tag: 'Bestseller', name: 'Samosa', categoryId: 'cat-4', price: 30, description: 'Crispy and spicy potato samosa.', image: '/products/samosa.jpg', available: true, active: true, createdAt: minutesAgo(15 * 60 * 24 - 11 * 60) },
  { id: 'p-10', vendorId: 'v-1', name: 'Kachori', categoryId: 'cat-4', price: 25, description: 'Stuffed kachori with masala filling.', image: '/products/kachori.jpg', available: true, active: true, createdAt: minutesAgo(19 * 60 * 24 - 11 * 60) },
  { id: 'p-11', name: 'Veg Sandwich', categoryId: 'cat-4', price: 50, description: 'Fresh and healthy vegetable sandwich.', image: '/products/veg-sandwich.jpg', available: false, active: true, createdAt: minutesAgo(30 * 60 * 24 - 11 * 60) },
  { id: 'p-12', vendorId: 'v-1', name: 'Biscuits', categoryId: 'cat-5', price: 15, description: 'Assorted everyday biscuits.', image: '/products/biscuits.jpg', available: true, active: true, createdAt: minutesAgo(40 * 60 * 24 - 11 * 60) },
  { id: 'p-13', tag: 'New Arrival', name: 'Cappuccino', categoryId: 'cat-3', price: 60, description: 'Rich and creamy coffee with fresh milk.', image: '/products/cappuccino.jpg', available: true, active: true, createdAt: minutesAgo(3 * 60 * 24 - 11 * 60) },
  { id: 'p-14', name: 'Veg Burger', categoryId: 'cat-4', price: 70, description: 'Classic veg burger with fresh veggies.', image: '/products/veg-burger.jpg', available: false, active: true, createdAt: minutesAgo(26 * 60 * 24 - 11 * 60) },
  { id: 'p-15', mrp: 70, name: 'Butter Cookies', categoryId: 'cat-5', price: 60, description: 'Premium butter cookies.', image: '/products/butter-cookies.jpg', available: true, active: true, createdAt: minutesAgo(45 * 60 * 24 - 11 * 60) },
  { id: 'p-16', name: 'Ginger Tea', categoryId: 'cat-2', price: 25, description: 'Hot tea with a fresh ginger flavour.', image: '/products/ginger-tea.jpg', available: true, active: true, createdAt: minutesAgo(33 * 60 * 24 - 11 * 60) },
];

const NAMES = [
  ['Rohit Sharma', 'Sector 62'], ['Priya Verma', 'Sector 63'], ['Amit Joshi', 'Block B'], ['Neha Gupta', 'Sector 12'],
  ['Vikram Singh', 'Sector 61'], ['Kiran Sharma', 'Sector 15'], ['Rajiv Kumar', 'Sector 71'], ['Simran Kaur', 'Sector 52'],
  ['Ankit Mishra', 'Sector 18'], ['Pooja Yadav', 'Sector 76'], ['Sahil Khan', 'Sector 50'], ['Meera Nair', 'Sector 44'],
];

export const customers = NAMES.map(([name, area], i) => ({
  id: `u-${i + 1}`,
  name,
  phone: `98765${String(43210 + i * 1137).slice(0, 5)}`,
  email: `${name.replace(' ', '').toLowerCase()}@example.com`,
  active: i !== 4,
  joinedAt: daysAgo(60 - i * 4),
  addresses: [
    { id: `a-${i}-1`, label: 'Home', line: `House ${12 + i * 7}, ${area}`, city: 'Noida', pincode: `2013${String(i).padStart(2, '0')}` },
    ...(i % 3 === 0 ? [{ id: `a-${i}-2`, label: 'Office', line: `3rd Floor, Tower B, Sector 62`, city: 'Noida', pincode: '201309' }] : []),
  ],
}));

// loginCreated: a Firebase login exists (mocked until the backend is ready).
export const deliveryStaff = [
  { id: 'd-1', name: 'Rakesh Kumar', phone: '9000000001', email: 'rakesh@clickmark24.test', area: 'Sector 62', active: true, loginCreated: true, joinedAt: daysAgo(60) },
  { id: 'd-2', name: 'Sandeep Singh', phone: '9000000002', email: 'sandeep@clickmark24.test', area: 'Sector 18', active: true, loginCreated: true, joinedAt: daysAgo(30) },
  { id: 'd-3', name: 'Mohan Lal', phone: '9000000003', email: 'mohan@clickmark24.test', area: 'Sector 15', active: false, loginCreated: true, joinedAt: daysAgo(90) },
  { id: 'd-4', name: 'Amit Yadav', phone: '9000000004', email: 'amit@clickmark24.test', area: 'Sector 62', active: true, loginCreated: true, joinedAt: daysAgo(20) },
  { id: 'd-5', name: 'Ravi Paswan', phone: '9000000005', email: 'ravi@clickmark24.test', area: 'Sector 12', active: true, loginCreated: true, joinedAt: daysAgo(12) },
  { id: 'd-6', name: 'Manoj Singh', phone: '9000000006', email: 'manoj@clickmark24.test', area: 'Sector 18', active: true, loginCreated: true, joinedAt: daysAgo(5) },
  { id: 'd-7', name: 'Abhishek Verma', phone: '9000000007', email: 'abhishek@clickmark24.test', area: 'Sector 71', active: false, loginCreated: false, joinedAt: daysAgo(3) },
];

// Vendors: shops selling their own products through Click Mart 24 (v-1 sells p-10 Kachori and p-12 Biscuits).
export const vendors = [
  { id: 'v-1', name: 'Suresh Sharma', shopName: 'Sharma Snacks Corner', phone: '9000000101', email: 'sharma.snacks@clickmark24.test', area: 'Sector 18', approval: 'approved', active: true, loginCreated: true, joinedAt: daysAgo(25) },
  { id: 'v-2', name: 'Fatima Begum', shopName: 'Noor Bakery', phone: '9000000102', email: 'noor.bakery@clickmark24.test', area: 'Sector 62', approval: 'pending', active: true, loginCreated: false, note: 'We bake fresh rusks and cookies every morning.', joinedAt: daysAgo(1) },
];

// Small seeded random so the demo data looks the same on every load.
let seed = 24;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const item = (productId, qty) => {
  const p = products.find((x) => x.id === productId);
  return { productId, name: p.name, price: p.price, qty, vendorId: p.vendorId || null };
};

const FLOW = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];
const STAFF_NAMES = Object.fromEntries(deliveryStaff.map((d) => [d.id, d.name]));
const PAST_STAFF = ['d-1', 'd-1', 'd-2', 'd-2', 'd-3', 'd-4', 'd-5', 'd-6'];

// Builds an order whose history walks the normal flow up to `status`.
const order = (customerId, items, status, createdMin, extra = {}) => {
  const c = customers.find((x) => x.id === customerId);
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryCharge = subtotal >= 100 ? 0 : 10;
  const deliveryPersonId = extra.deliveryPersonId ?? (FLOW.indexOf(status) >= 2 ? pick(status === 'Delivered' ? PAST_STAFF : ['d-1', 'd-2']) : null);
  const history = [];
  if (status === 'Rejected') {
    history.push({ status: 'Placed', at: minutesAgo(createdMin), by: 'Customer' });
    history.push({ status: 'Rejected', at: minutesAgo(createdMin - 3), by: 'Admin', note: 'Outside delivery area' });
  } else if (status === 'Cancelled') {
    history.push({ status: 'Placed', at: minutesAgo(createdMin), by: 'Customer' });
    history.push({ status: 'Accepted', at: minutesAgo(createdMin - 2), by: 'Admin' });
    history.push({ status: 'Cancelled', at: minutesAgo(createdMin - 6), by: 'Admin', note: 'Customer asked to cancel' });
  } else {
    const steps = FLOW.slice(0, FLOW.indexOf(status) + 1);
    const gap = Math.max(1, Math.min(5, Math.floor(createdMin / steps.length)));
    steps.forEach((st, i) =>
      history.push({ status: st, at: minutesAgo(createdMin - i * gap), by: i === 0 ? 'Customer' : i >= 3 ? STAFF_NAMES[deliveryPersonId] || 'Delivery' : 'Admin' }),
    );
  }
  return {
    id: '',
    customerId,
    customerName: c.name,
    phone: c.phone,
    address: c.addresses[0],
    notes: '',
    items,
    subtotal,
    deliveryCharge,
    total: subtotal + deliveryCharge,
    paymentMethod: 'COD',
    status,
    deliveryPersonId: status === 'Rejected' || status === 'Cancelled' ? null : deliveryPersonId,
    createdAt: minutesAgo(createdMin),
    history,
    ...extra,
  };
};

const randomItems = () => {
  const ids = ['p-1', 'p-2', 'p-4', 'p-5', 'p-6', 'p-7', 'p-8', 'p-9', 'p-10'];
  const n = 1 + Math.floor(rand() * 3);
  const chosen = [...new Set(Array.from({ length: n }, () => pick(ids)))];
  return chosen.map((id) => item(id, 1 + Math.floor(rand() * 3)));
};

const buildOrders = () => {
  const list = [];
  // Past 20 days: mostly delivered, a few rejected or cancelled.
  for (let d = 20; d >= 1; d--) {
    const count = 6 + Math.floor(rand() * 8);
    for (let k = 0; k < count; k++) {
      const r = rand();
      const status = r < 0.88 ? 'Delivered' : r < 0.95 ? 'Rejected' : 'Cancelled';
      list.push(order(pick(customers).id, randomItems(), status, d * 1440 - 8 * 60 - Math.floor(rand() * 600)));
    }
  }
  // Earlier today: delivered.
  for (let k = 0; k < 6; k++) list.push(order(pick(customers).id, randomItems(), 'Delivered', 420 - k * 50));
  // Live orders right now (oldest first).
  list.push(order('u-8', [item('p-4', 2), item('p-9', 1), item('p-10', 1)], 'Accepted', 74, { deliveryPersonId: null }));
  list.push(order('u-7', [item('p-1', 1), item('p-10', 1)], 'Delivered', 60, { deliveryPersonId: 'd-1' }));
  list.push(order('u-6', [item('p-2', 2), item('p-11', 1)], 'Rejected', 40));
  list.push(order('u-5', [item('p-7', 1), item('p-8', 1)], 'Delivered', 25, { deliveryPersonId: 'd-1' }));
  list.push(order('u-4', [item('p-9', 2), item('p-6', 2), item('p-5', 1)], 'Placed', 10, { notes: 'Extra chutney please' }));
  list.push(order('u-10', [item('p-13', 1), item('p-15', 1)], 'Out for Delivery', 30, { deliveryPersonId: 'd-1' }));
  list.push(order('u-9', [item('p-3', 2), item('p-12', 2)], 'Picked Up', 18, { deliveryPersonId: 'd-1' }));
  list.push(order('u-3', [item('p-1', 1), item('p-9', 1)], 'Out for Delivery', 8, { deliveryPersonId: 'd-2' }));
  list.push(order('u-2', [item('p-4', 2), item('p-10', 1)], 'Accepted', 5, { deliveryPersonId: 'd-2' }));
  list.push(order('u-1', [item('p-1', 2), item('p-9', 1), item('p-6', 1)], 'Preparing', 2, { deliveryPersonId: 'd-1', notes: 'Less sugar in chai please' }));

  list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const first = 24049 - list.length;
  list.forEach((o, i) => (o.id = `CM${first + i}`));
  return list.reverse();
};

export const orders = buildOrders();

export const enquiries = [
  { id: 'e-1', name: 'Rohit Singh', phone: '9811100001', city: 'Patna', state: 'Bihar', message: 'I have a shop near the bus stand and want to open a Click Mart 24 outlet.', status: 'New', notes: '', createdAt: minutesAgo(90) },
  { id: 'e-2', name: 'Priya Kumari', phone: '9811100002', city: 'Indore', state: 'Madhya Pradesh', message: 'Interested in franchise. Please share investment details.', status: 'Contacted', notes: '', createdAt: minutesAgo(26 * 60) },
  { id: 'e-3', name: 'Amit Verma', phone: '9811100003', city: 'Lucknow', state: 'Uttar Pradesh', message: 'Looking for a franchise near the college area.', status: 'Contacted', notes: '', createdAt: daysAgo(1.4) },
  { id: 'e-4', name: 'Sanjay Kumar', phone: '9811100004', city: 'Jaipur', state: 'Rajasthan', message: 'Can I start with a small kiosk? What is the minimum space needed?', status: 'New', notes: '', createdAt: daysAgo(2) },
  { id: 'e-5', name: 'Neha Sharma', phone: '9811100005', city: 'Bhopal', state: 'Madhya Pradesh', message: 'We run a bakery and want to add Click Mart 24 chai.', status: 'Contacted', notes: '', createdAt: daysAgo(3) },
  { id: 'e-6', name: 'Vikas Yadav', phone: '9811100006', city: 'Kanpur', state: 'Uttar Pradesh', message: 'Please call me in the evening after 6 PM.', status: 'Closed', notes: '', createdAt: daysAgo(4) },
  { id: 'e-7', name: 'Deepak Gupta', phone: '9811100007', city: 'Patna', state: 'Bihar', message: 'How much is the franchise fee and royalty?', status: 'Contacted', notes: '', createdAt: daysAgo(5) },
  { id: 'e-8', name: 'Ankit Sinha', phone: '9811100008', city: 'Gwalior', state: 'Madhya Pradesh', message: 'Interested but budget is limited, please share options.', status: 'Closed', notes: '', createdAt: daysAgo(6) },
  { id: 'e-9', name: 'Karan Mehta', phone: '9811100009', city: 'Agra', state: 'Uttar Pradesh', message: 'Want to open near the railway station.', status: 'New', notes: '', createdAt: daysAgo(9) },
  { id: 'e-10', name: 'Anjali Rao', phone: '9811100010', city: 'Jabalpur', state: 'Madhya Pradesh', message: 'Do you give training and setup support?', status: 'Closed', notes: '', createdAt: daysAgo(12) },
];

export const storeSettings = {
  storeName: 'Click Mart 24',
  logo: '/logo.jpeg',
  phone: '9000000000',
  email: 'support@clickmark24.test',
  address: 'Shop 4, Sector 62 Market, Noida, Uttar Pradesh - 201309',
  minOrderValue: 50,
  deliveryCharge: 10,
  freeDeliveryAbove: 100,
  openingTime: '08:00',
  closingTime: '22:00',
  isOpen: true,
};

export const adminProfile = { name: 'Admin', email: DEMO_ADMIN.email, phone: '9000000099', role: 'Super Admin' };
