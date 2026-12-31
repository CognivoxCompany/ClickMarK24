import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useAdminApi } from '../lib/useAdminApi';

// The admin panel's data, loaded from the backend (/api/admin/*) once an admin is signed in.
// Every action saves on the server first and then updates the copy here. Actions never throw: they return the
// saved item (or true), or null when it failed, and the reason is shown in a message at the bottom of the page.

const EMPTY = {
  categories: [],
  products: [],
  customers: [],
  deliveryStaff: [],
  orders: [],
  enquiries: [],
  settings: {},
  adminProfile: null,
  unreadChats: 0, // support chats waiting for an answer
};
const POLL_MS = 15_000; // new orders and enquiries

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const CATEGORY_FIELDS = ['name', 'emoji', 'image', 'description', 'active', 'sortOrder'];
const PRODUCT_FIELDS = ['name', 'categoryId', 'price', 'mrp', 'tag', 'description', 'images', 'sizes', 'sponsored', 'deliveryIncluded', 'available', 'active', 'vendorId'];
const STAFF_FIELDS = ['name', 'phone', 'email', 'area', 'active'];

const toProfile = (u) => ({ ...u, role: u.title || 'Admin' });
// The pages show the first address as the default one.
const toCustomer = (c) => ({ ...c, addresses: [...(c.addresses || [])].sort((a, b) => Number(b.isDefault || 0) - Number(a.isDefault || 0)) });
const replace = (list, item) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, item]);
const mergeNewest = (list, fresh) => {
  const ids = new Set(fresh.map((x) => x.id));
  return [...fresh, ...list.filter((x) => !ids.has(x.id))];
};
// The first problem in words, for example "sizes: Each size can be added only once".
const messageOf = (e) => {
  const d = Array.isArray(e.details) ? e.details.find((x) => x?.field) : null;
  return d ? `${d.field.replace(/^body\./, '')}: ${d.message}` : e.message;
};

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { admin } = useAuth();
  const { call, upload } = useAdminApi();
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const signedIn = Boolean(admin);

  // `call` changes with every render of AuthProvider; the ref keeps the effects below from re-running for that.
  const callRef = useRef(call);
  useEffect(() => {
    callRef.current = call;
  }, [call]);

  const load = useCallback(async () => {
    const api = (...args) => callRef.current(...args);
    const all = async (path) => {
      const items = [];
      for (let page = 1; ; page += 1) {
        const r = await api(`${path}?limit=1000&page=${page}`);
        items.push(...r.items);
        if (!r.items.length || items.length >= r.total) return items;
      }
    };
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    try {
      const [categories, products, customers, deliveryStaff, orders, enquiries, settings, profile] = await Promise.all([
        api('/api/admin/categories'),
        all('/api/admin/products'),
        all('/api/admin/customers'),
        api('/api/admin/delivery-staff'),
        all('/api/admin/orders'),
        all('/api/admin/enquiries'),
        api('/api/admin/settings'),
        api('/api/admin/profile'),
      ]);
      setData((d) => ({ ...d, categories, products, customers: customers.map(toCustomer), deliveryStaff, orders, enquiries, settings, adminProfile: toProfile(profile) }));
      setLoadError('');
      setStatus('ready');
    } catch (e) {
      setLoadError(e.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setData(EMPTY);
      setStatus('idle');
      return;
    }
    load();
  }, [signedIn, load]);

  const refreshUnreadChats = useCallback(async () => {
    try {
      const { chats } = await callRef.current('/api/admin/support/unread');
      setData((d) => (d.unreadChats === chats ? d : { ...d, unreadChats: chats }));
    } catch {
      /* the badge stays as it is until the next try */
    }
  }, []);
  const refreshProducts = useCallback(async () => {
    try {
      const items = [];
      for (let page = 1; ; page += 1) {
        const r = await callRef.current(`/api/admin/products?limit=1000&page=${page}`);
        items.push(...r.items);
        if (!r.items.length || items.length >= r.total) break;
      }
      setData((d) => ({ ...d, products: items }));
    } catch {
      /* keep what is shown */
    }
  }, []);

  // New orders, enquiries and support messages show up without reloading the page.
  useEffect(() => {
    if (status !== 'ready') return undefined;
    refreshUnreadChats();
    const t = setInterval(async () => {
      // Also while another tab is in front, so the voice alert for a new order is heard.
      refreshUnreadChats();
      try {
        const [o, e] = await Promise.all([callRef.current('/api/admin/orders?limit=100'), callRef.current('/api/admin/enquiries?limit=100')]);
        setData((d) => ({ ...d, orders: mergeNewest(d.orders, o.items), enquiries: mergeNewest(d.enquiries, e.items) }));
      } catch {
        /* offline for a moment: try again on the next tick */
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [status, refreshUnreadChats]);

  const actions = useMemo(() => {
    const update = (key, fn) => setData((d) => ({ ...d, [key]: fn(d[key]) }));
    const send = (path, method, body) => call(path, { method, ...(body === undefined ? {} : { body }) });
    const attempt = async (fn) => {
      try {
        setNotice('');
        return (await fn()) ?? true;
      } catch (e) {
        setNotice(messageOf(e));
        return null;
      }
    };
    const save = (key, path, fields) => (item) =>
      attempt(async () => {
        const saved = await send(item.id ? `${path}/${item.id}` : path, item.id ? 'PUT' : 'POST', pick(item, fields));
        update(key, (list) => replace(list, saved));
        return saved;
      });
    const remove = (key, path) => (id) =>
      attempt(async () => {
        await send(`${path}/${id}`, 'DELETE');
        update(key, (list) => list.filter((x) => x.id !== id));
      });
    const order = (path, method, body) =>
      attempt(async () => {
        const saved = await send(path, method, body);
        update('orders', (list) => (list.some((o) => o.id === saved.id) ? replace(list, saved) : [saved, ...list]));
        return saved;
      });

    return {
      // Uploads one picture and returns its address. Throws, so forms can show the reason next to the picture.
      uploadImage: async (file, folder) => (await upload(`/api/admin/uploads?folder=${folder}`, 'image', file)).url,

      saveCategory: save('categories', '/api/admin/categories', CATEGORY_FIELDS),
      reorderCategories: (ids) =>
        attempt(async () => {
          const list = await send('/api/admin/categories/reorder', 'POST', { ids });
          update('categories', () => list);
        }),
      deleteCategory: (id) =>
        attempt(async () => {
          await send(`/api/admin/categories/${id}`, 'DELETE');
          setData((d) => ({
            ...d,
            categories: d.categories.filter((c) => c.id !== id),
            products: d.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p)),
          }));
        }),

      saveProduct: save('products', '/api/admin/products', PRODUCT_FIELDS),
      // Pieces in stock; null = not counted.
      setStock: (id, stock) =>
        attempt(async () => {
          const saved = await send(`/api/admin/products/${id}/stock`, 'PATCH', { stock });
          update('products', (list) => replace(list, saved));
          return saved;
        }),
      deleteProduct: remove('products', '/api/admin/products'),

      saveCustomer: ({ id, active, addresses, ...rest }) =>
        attempt(async () => {
          let saved;
          if (active !== undefined) saved = await send(`/api/admin/customers/${id}/block`, 'PATCH', { blocked: !active });
          const body = pick(rest, ['name', 'email']);
          if (addresses) body.addresses = addresses.map((a, i) => ({ ...a, isDefault: i === 0 }));
          if (Object.keys(body).length) saved = await send(`/api/admin/customers/${id}`, 'PUT', body);
          update('customers', (list) => replace(list, toCustomer(saved)));
          return saved;
        }),

      saveDeliveryPerson: save('deliveryStaff', '/api/admin/delivery-staff', STAFF_FIELDS),
      // Returns the password-setup link to send to the person.
      createDeliveryLogin: (id) =>
        attempt(async () => {
          const r = await send(`/api/admin/delivery-staff/${id}/create-login`, 'POST');
          update('deliveryStaff', (list) => replace(list, r.staff));
          return r.passwordSetupLink;
        }),
      deleteDeliveryPerson: remove('deliveryStaff', '/api/admin/delivery-staff'),

      saveEnquiry: ({ id, ...rest }) =>
        attempt(async () => {
          const saved = await send(`/api/admin/enquiries/${id}`, 'PATCH', pick(rest, ['status', 'notes']));
          update('enquiries', (list) => replace(list, saved));
          return saved;
        }),
      deleteEnquiry: remove('enquiries', '/api/admin/enquiries'),

      // Settings → Store saves on the server itself; this only refreshes the copy used by the other pages.
      setSettings: (settings) => update('settings', (s) => ({ ...s, ...settings })),
      // Throws, so the form can show the reason.
      saveAdminProfile: async (p) => {
        const saved = await send('/api/admin/profile', 'PUT', { name: p.name, ...(p.phone ? { phone: p.phone } : {}) });
        update('adminProfile', () => toProfile(saved));
      },

      updateOrderStatus: (id, next, note) => order(`/api/admin/orders/${id}/status`, 'PATCH', { status: next, ...(note ? { note } : {}) }),
      assignDelivery: (id, deliveryPersonId) => order(`/api/admin/orders/${id}/assign`, 'PATCH', { deliveryPersonId }),
      // Answers a customer who asked to cancel; `note` tells them why it was declined.
      answerCancelRequest: (id, approve, note) => order(`/api/admin/orders/${id}/cancel-request`, 'POST', { approve, ...(note ? { note } : {}) }),
      // Notes that the refund was sent in the Razorpay dashboard. Moves no money.
      markRefunded: (id) => order(`/api/admin/orders/${id}/refunded`, 'POST', {}),
      setStoreOpen: (isOpen) =>
        attempt(async () => {
          const saved = await send('/api/admin/settings', 'PUT', { isOpen });
          update('settings', (s) => ({ ...s, isOpen: saved.isOpen }));
        }),
      // Phone / walk-in order. Prices and the delivery charge come from the server.
      createOrder: (body) => order('/api/admin/orders', 'POST', body),
      deleteOrders: (ids) =>
        attempt(async () => {
          await send('/api/admin/orders', 'DELETE', { ids });
          update('orders', (list) => list.filter((o) => !ids.includes(o.id)));
        }),
    };
  }, [call, upload]);

  return (
    <DataContext.Provider value={{ ...data, ...actions, refreshProducts, refreshUnreadChats, status, loadError, reload: load }}>
      {children}
      {notice && (
        <div role="alert" className="fixed inset-x-3 bottom-4 z-[60] mx-auto flex max-w-xl items-start gap-3 rounded-xl bg-rose-700 px-4 py-3 text-white shadow-xl">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="min-w-0 flex-1">Not saved. {notice}</p>
          <button onClick={() => setNotice('')} aria-label="Close message">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </DataContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => useContext(DataContext);
