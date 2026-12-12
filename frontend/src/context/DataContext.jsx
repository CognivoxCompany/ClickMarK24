import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as mock from '../data/mockData';
import { uid } from '../lib/format';

// Frontend-only data store. Saved in localStorage so changes survive a refresh.
// When the backend is ready, replace each action with an API call.
const STORAGE_KEY = 'cm24-data-v8';

const initialData = () => ({
  categories: mock.categories,
  products: mock.products,
  customers: mock.customers,
  deliveryStaff: mock.deliveryStaff,
  orders: mock.orders,
  enquiries: mock.enquiries,
  settings: mock.storeSettings,
  adminProfile: mock.adminProfile,
});

const load = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    /* ignore broken storage */
  }
  return initialData();
};

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const actions = useMemo(() => {
    const update = (key, fn) => setData((d) => ({ ...d, [key]: fn(d[key]) }));
    const upsert = (key, prefix) => (item) =>
      update(key, (list) =>
        item.id ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, { ...item, id: uid(prefix) }],
      );
    const remove = (key) => (id) => update(key, (list) => list.filter((x) => x.id !== id));

    return {
      saveCategory: upsert('categories', 'cat'),
      deleteCategory: remove('categories'),
      saveProduct: upsert('products', 'p'),
      deleteProduct: remove('products'),
      saveCustomer: upsert('customers', 'u'),
      saveDeliveryPerson: (item) =>
        upsert('deliveryStaff', 'd')(item.id ? item : { loginCreated: false, ...item, joinedAt: new Date().toISOString() }),
      deleteDeliveryPerson: remove('deliveryStaff'),
      saveEnquiry: upsert('enquiries', 'e'),
      deleteEnquiry: remove('enquiries'),
      saveSettings: (settings) => setData((d) => ({ ...d, settings })),
      saveAdminProfile: (adminProfile) => setData((d) => ({ ...d, adminProfile })),

      updateOrderStatus: (orderId, status, note, by = 'Admin') =>
        update('orders', (list) =>
          list.map((o) =>
            o.id === orderId
              ? { ...o, status, history: [...o.history, { status, at: new Date().toISOString(), by, note }] }
              : o,
          ),
        ),

      assignDelivery: (orderId, deliveryPersonId) =>
        update('orders', (list) => list.map((o) => (o.id === orderId ? { ...o, deliveryPersonId } : o))),

      deleteOrders: (ids) => update('orders', (list) => list.filter((o) => !ids.includes(o.id))),

      // Admin "Add Order" (e.g. a phone order). New ID = highest number + 1.
      createOrder: (order) =>
        update('orders', (list) => {
          const maxNum = list.reduce((m, o) => Math.max(m, Number(o.id.replace(/\D/g, '')) || 0), 24000);
          const now = new Date().toISOString();
          return [
            {
              ...order,
              id: `CM${maxNum + 1}`,
              paymentMethod: 'COD',
              status: 'Placed',
              deliveryPersonId: null,
              createdAt: now,
              history: [{ status: 'Placed', at: now, by: 'Admin (phone order)' }],
            },
            ...list,
          ];
        }),

      resetDemoData: () => setData(initialData()),
    };
  }, []);

  return <DataContext.Provider value={{ ...data, ...actions }}>{children}</DataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => useContext(DataContext);
