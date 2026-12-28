import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  Layers,
  MapPin,
  Package,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  XCircle,
  Ban,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import { NEXT_STATUS, ORDER_STATUSES, PAYMENT_STATUS_STYLES, STATUS_STYLES, paymentMethodLabel, paymentStatusLabel, paymentStatusOf, statusLabel } from '../../lib/constants';
import { formatCurrency, timeAgo } from '../../lib/format';
import { ResponsiveTable } from '../../components/admin/kit';

// Design: Admin_Ui/ClickMark24 Orders Dashboard.png

const PAGE_SIZE = 8;
const DAY = 24 * 60 * 60 * 1000;

const STATUS_ICON = {
  Placed: Clock,
  Accepted: CheckCircle2,
  Preparing: ChefHat,
  'Picked Up': PackageCheck,
  'Out for Delivery': Truck,
  Delivered: CheckCircle2,
  Rejected: XCircle,
  Cancelled: Ban,
};

// Status cards across the top. "match" decides which orders a card counts.
const CARDS = [
  { key: 'all', label: 'All Orders', icon: Layers, tone: 'bg-[#fbe3d3] text-[#d9662a]', match: () => true },
  { key: 'Placed', label: 'New', icon: Package, tone: 'bg-violet-100 text-violet-600', match: (s) => s === 'Placed' },
  { key: 'Accepted', label: 'Accepted', icon: CheckCircle2, tone: 'bg-green-50 text-green-600', match: (s) => s === 'Accepted' },
  { key: 'Preparing', label: 'Preparing', icon: ChefHat, tone: 'bg-violet-50 text-violet-600', match: (s) => s === 'Preparing' },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: Truck, tone: 'bg-orange-50 text-orange-500', match: (s) => s === 'Out for Delivery' || s === 'Picked Up' },
  { key: 'Delivered', label: 'Delivered', icon: CheckCircle2, tone: 'bg-green-50 text-green-600', match: (s) => s === 'Delivered' },
  { key: 'Rejected', label: 'Rejected', icon: XCircle, tone: 'bg-rose-50 text-rose-500', match: (s) => s === 'Rejected' },
];

const DATE_FILTERS = {
  all: { label: 'All Dates', test: () => true },
  today: { label: 'Today', test: (t, start) => t >= start },
  yesterday: { label: 'Yesterday', test: (t, start) => t >= start - DAY && t < start },
  week: { label: 'Last 7 Days', test: (t, start) => t >= start - 6 * DAY },
  month: { label: 'Last 30 Days', test: (t, start) => t >= start - 29 * DAY },
};

const phoneFmt = (p) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`;
const area = (a) => `${a.line.split(',').pop().trim()}, ${a.city}`;
const dateTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', ',').toUpperCase().replace(/(\d+) ([A-Z]{3})/, (m, d, mo) => `${d} ${mo[0]}${mo.slice(1).toLowerCase()}`);

function StatusPill({ status }) {
  const Icon = STATUS_ICON[status] || Clock;
  return (
    <span className={`inline-flex min-w-32 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-semibold ${STATUS_STYLES[status]}`}>
      <Icon className="h-5 w-5 shrink-0" /> {statusLabel(status)}
    </span>
  );
}

function pageList(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, 2, 3, 4, 5, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

function EditOrderModal({ order, onClose }) {
  const { deliveryStaff, updateOrderStatus, assignDelivery } = useData();
  const [status, setStatus] = useState(order.status);
  const [person, setPerson] = useState(order.deliveryPersonId || '');
  const [note, setNote] = useState('');
  const options = [order.status, ...NEXT_STATUS[order.status]];

  const save = async () => {
    // The person first: "Picked Up" and later need one.
    if ((person || null) !== order.deliveryPersonId && !(await assignDelivery(order.id, person || null))) return;
    if (status !== order.status && !(await updateOrderStatus(order.id, status, note.trim() || undefined))) return;
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit order #${order.id}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Status" hint={options.length === 1 ? 'This order is closed.' : 'Only the next steps are allowed.'}>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={options.length === 1}>
            {options.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        </Field>
        {(status === 'Rejected' || status === 'Cancelled') && status !== order.status && (
          <Field label="Reason (shown to customer)">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
        <Field label="Delivery person">
          <Select value={person} onChange={(e) => setPerson(e.target.value)} disabled={['Delivered', 'Rejected', 'Cancelled'].includes(order.status)}>
            <option value="">Not assigned</option>
            {deliveryStaff
              .filter((d) => d.active || d.id === order.deliveryPersonId)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

function AddOrderModal({ onClose }) {
  const { products, categories, settings, createOrder } = useData();
  const available = products.filter((p) => p.active && p.available && categories.find((c) => c.id === p.categoryId)?.active);
  const [form, setForm] = useState({ name: '', phone: '', line: '', city: 'Noida', pincode: '', notes: '' });
  const [qty, setQty] = useState({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // One row per product, or per size when it has sizes.
  const choices = available.flatMap((p) =>
    p.sizes?.length
      ? p.sizes.filter((s) => s.available).map((s) => ({ key: `${p.id}|${s.name}`, productId: p.id, size: s.name, name: `${p.name} (${s.name})`, price: s.price ?? p.price, deliveryIncluded: p.deliveryIncluded }))
      : [{ key: p.id, productId: p.id, size: '', name: p.name, price: p.price, deliveryIncluded: p.deliveryIncluded }],
  );
  const items = choices.filter((c) => qty[c.key] > 0).map((c) => ({ ...c, qty: qty[c.key] }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const noCharge = settings.deliveryChargeMode === 'included' || items.every((i) => i.deliveryIncluded);
  const deliveryCharge = noCharge || (settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove) ? 0 : Number(settings.deliveryCharge) || 0;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter customer name';
    if (!/^\d{10}$/.test(form.phone)) errs.phone = 'Enter a 10-digit phone number';
    if (!form.line.trim()) errs.line = 'Enter address';
    if (!items.length) errs.items = 'Add at least one item';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const saved = await createOrder({
      customerName: form.name.trim(),
      phone: form.phone,
      address: { label: 'Other', line: form.line.trim(), city: form.city.trim(), pincode: form.pincode },
      notes: form.notes.trim(),
      items: items.map(({ productId, size, qty: n }) => ({ productId, size, qty: n })),
    });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title="Add order (phone / walk-in)"
      footer={
        <>
          <span className="mr-auto self-center font-semibold text-slate-900">Total {formatCurrency(subtotal + deliveryCharge)}</span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Create order'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Customer name" error={errors.name}>
            <Input value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <Input inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>
        <Field label="Address" error={errors.line}>
          <Input value={form.line} onChange={set('line')} placeholder="House, street, sector" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City">
            <Input value={form.city} onChange={set('city')} />
          </Field>
          <Field label="Pincode">
            <Input inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Items</p>
          {errors.items && <p className="mb-1 text-xs text-rose-600">{errors.items}</p>}
          <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
            {choices.map((p) => (
              <li key={p.key} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="flex-1">
                  {p.name} <span className="text-slate-400">{formatCurrency(p.price)}</span>
                </span>
                <input
                  type="number"
                  min="0"
                  value={qty[p.key] || ''}
                  placeholder="0"
                  onChange={(e) => setQty({ ...qty, [p.key]: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-16 rounded-md px-2 py-1 text-right ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </li>
            ))}
          </ul>
        </div>
        <Field label="Notes (optional)">
          <Input value={form.notes} onChange={set('notes')} />
        </Field>
      </div>
    </Modal>
  );
}

export default function Orders() {
  const { orders, deliveryStaff, categories, products, updateOrderStatus, deleteOrders } = useData();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const [query, setQuery] = useState('');
  const [dateKey, setDateKey] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null); // array of ids
  const [adding, setAdding] = useState(false);

  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    if (s === 'all') next.delete('status');
    else next.set('status', s);
    setParams(next, { replace: true });
  };

  useEffect(() => setPage(1), [status, query, dateKey]);

  const card = CARDS.find((c) => c.key === status);
  const matchStatus = (s) => (status === 'all' ? true : card ? card.match(s) : s === status);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return orders
      .filter((o) => matchStatus(o.status))
      .filter((o) => DATE_FILTERS[dateKey].test(new Date(o.createdAt).getTime(), start))
      .filter((o) => !q || o.id.toLowerCase().includes(q) || o.phone.includes(q.replace(/\D/g, '') || '§') || o.customerName.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, status, query, dateKey]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const staff = (id) => deliveryStaff.find((d) => d.id === id);
  const emojiOf = (productId) => categories.find((c) => c.id === products.find((p) => p.id === productId)?.categoryId)?.emoji || '🛍️';

  const allOnPage = rows.length > 0 && rows.every((o) => selected.includes(o.id));
  const toggleAll = () => setSelected(allOnPage ? selected.filter((id) => !rows.some((o) => o.id === id)) : [...new Set([...selected, ...rows.map((o) => o.id)])]);
  const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const selectedPlaced = orders.filter((o) => selected.includes(o.id) && o.status === 'Placed');

  return (
    <div className="space-y-5">
      {/* Status cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-7">
        {CARDS.map(({ key, label, icon: Icon, tone, match }) => {
          const active = status === key;
          return (
            <button
              key={key}
              onClick={() => setStatus(key)}
              className={`flex items-start gap-3 rounded-2xl p-4 text-left shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md ${
                active ? 'bg-[#fdf0e6] ring-2 ring-[#f2c79f]' : 'bg-white/90 ring-black/5'
              }`}
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <span>
                <span className={`block text-[16px] ${active ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{label}</span>
                <span className="mt-1 block text-3xl font-bold text-slate-900">{orders.filter((o) => match(o.status)).length}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Order ID, Customer Name or Phone..."
            className="w-full rounded-xl bg-white py-3 pl-12 pr-4 text-[16px] shadow-sm ring-1 ring-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
        </label>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <label className="relative min-w-0">
            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
            <select
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="w-full appearance-none rounded-xl bg-white py-3 pl-11 pr-10 text-[16px] text-slate-800 shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
            >
              {Object.entries(DATE_FILTERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
            <ChevronRight className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-slate-700" />
          </label>
          <label className="relative min-w-0">
            <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full appearance-none rounded-xl bg-white py-3 pl-11 pr-10 text-[16px] text-slate-800 shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
            >
              <option value="all">All Status</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>
            <ChevronRight className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-slate-700" />
          </label>
          <button
            onClick={() => setAdding(true)}
            className="col-span-2 flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-5 py-3 text-[16px] font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-5 w-5" /> Add Order
          </button>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm ring-1 ring-brand-100">
          <span className="font-semibold text-brand-700">{selected.length} selected</span>
          {selectedPlaced.length > 0 && (
            <Button
              size="sm"
              variant="accent"
              onClick={() => {
                selectedPlaced.forEach((o) => updateOrderStatus(o.id, 'Accepted'));
                setSelected([]);
              }}
            >
              Accept {selectedPlaced.length} new
            </Button>
          )}
          <Button size="sm" variant="secondary" className="text-rose-600" onClick={() => setToDelete(selected)}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
          <button onClick={() => setSelected([])} className="ml-auto text-slate-600 hover:underline">
            Clear
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl bg-white/90 shadow-sm ring-1 ring-black/5">
        {rows.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="No orders found" text="Try another filter or search." />
        ) : (
          <ResponsiveTable className="min-w-full text-sm">
              <thead className="bg-slate-100 text-left text-slate-900">
                <tr>
                  <th className="w-10 px-2.5 py-3">
                    <input type="checkbox" checked={allOnPage} onChange={toggleAll} className="h-5 w-5 accent-brand-600" aria-label="Select all on page" />
                  </th>
                  <th className="px-2.5 py-3 font-semibold" data-label="Order ID">
                    <span className="mr-1">#</span>Order ID
                  </th>
                  <th className="px-2.5 py-3 font-semibold">Customer</th>
                  <th className="hidden px-2.5 py-3 font-semibold 2xl:table-cell">Phone</th>
                  <th className="px-2.5 py-3 font-semibold">Amount</th>
                  <th className="px-2.5 py-3 font-semibold">Items</th>
                  <th className="px-2.5 py-3 font-semibold">Status</th>
                  <th className="px-2.5 py-3 font-semibold">Assigned To</th>
                  <th className="px-2.5 py-3 font-semibold">Order Time</th>
                  <th className="px-2.5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((o) => {
                  const itemCount = o.items.reduce((s, i) => s + i.qty, 0);
                  const person = staff(o.deliveryPersonId);
                  return (
                    <tr key={o.id} className={selected.includes(o.id) ? 'bg-brand-50/70' : 'hover:bg-slate-50'}>
                      <td className="px-2.5 py-2.5">
                        <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggle(o.id)} className="h-5 w-5 accent-brand-600" aria-label={`Select ${o.id}`} />
                      </td>
                      <td className="px-2.5 py-2.5">
                        <Link to={`/admin/orders/${o.id}`} className="inline-block whitespace-nowrap rounded-md bg-[#f9ebe5] px-2.5 py-1.5 font-bold text-[#7a2e14] hover:bg-[#f4dccf]">
                          #{o.id}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="flex items-center gap-1 text-sm text-slate-600">
                          <MapPin className="h-4 w-4 fill-orange-500 text-white" /> {area(o.address)}
                        </p>
                        <a href={`tel:${o.phone}`} className="hidden items-center gap-1 text-sm text-slate-600 hover:text-brand-600 lg:flex 2xl:hidden">
                          <Phone className="h-3.5 w-3.5" /> {phoneFmt(o.phone)}
                        </a>
                      </td>
                      <td className="hidden whitespace-nowrap px-2.5 py-2.5 2xl:table-cell">
                        <a href={`tel:${o.phone}`} className="flex items-center gap-1.5 text-slate-800 hover:text-brand-600">
                          <Phone className="h-4 w-4" /> {phoneFmt(o.phone)}
                        </a>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <p className="text-base font-bold text-slate-900">{formatCurrency(o.total)}</p>
                        <span
                          className={`mt-0.5 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${PAYMENT_STATUS_STYLES[paymentStatusOf(o)]}`}
                          title="Payment method · status"
                        >
                          {paymentMethodLabel(o)} · {paymentStatusLabel(o)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5" title={o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}>
                        <div className="flex items-center gap-1">
                          {o.items.slice(0, 2).map((i) => (
                            <span key={`${i.productId}|${i.size || ""}`} className="flex h-9 w-9 items-center justify-center rounded-md bg-[#fbe3d3] text-xl">
                              {emojiOf(i.productId)}
                            </span>
                          ))}
                          <span className="ml-1 text-slate-800">
                            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <StatusPill status={o.status} />
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-slate-800">
                        {person ? (
                          <span className="flex items-center gap-1.5">
                            <User className="h-4 w-4" /> {person.name.split(' ')[0]}
                          </span>
                        ) : (
                          <span className="pl-4 text-slate-500">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5">
                        <p className="text-slate-800">{dateTime(o.createdAt)}</p>
                        <p className="text-sm text-slate-500">{timeAgo(o.createdAt)}</p>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <div className="flex gap-1.5">
                          <button onClick={() => navigate(`/admin/orders/${o.id}`)} className="rounded-lg p-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50" aria-label="View">
                            <Eye className="h-5 w-5" />
                          </button>
                          <button onClick={() => setEditing(o)} className="rounded-lg p-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50" aria-label="Edit">
                            <Pencil className="h-5 w-5" />
                          </button>
                          <button onClick={() => setToDelete([o.id])} className="rounded-lg p-2 text-rose-600 ring-1 ring-slate-200 hover:bg-rose-50" aria-label="Delete">
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </ResponsiveTable>
        )}
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-slate-700">
            Showing {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length} orders
          </p>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setPage(current - 1)}
              disabled={current === 1}
              className="rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-slate-200 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            {pageList(current, pages).map((p, i) =>
              p === '…' ? (
                <span key={`e${i}`} className="px-1 text-slate-500">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`h-10 min-w-10 rounded-lg px-3 font-medium shadow-sm ring-1 ${p === current ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-800 ring-slate-200 hover:bg-slate-50'}`}
                >
                  {p}
                </button>
              ),
            )}
            <button
              onClick={() => setPage(current + 1)}
              disabled={current === pages}
              className="rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-slate-200 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {editing && <EditOrderModal order={editing} onClose={() => setEditing(null)} />}
      {adding && <AddOrderModal onClose={() => setAdding(false)} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={toDelete?.length > 1 ? `Delete ${toDelete.length} orders` : 'Delete order'}
        message="Deleted orders are removed from all lists and reports. This cannot be undone."
        onConfirm={() => {
          deleteOrders(toDelete);
          setSelected(selected.filter((id) => !toDelete.includes(id)));
        }}
      />
    </div>
  );
}
