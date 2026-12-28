import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  ChevronDown,
  Eye,
  Home,
  IndianRupee,
  Info,
  Mail,
  MapPin,
  Package,
  Pencil,
  Percent,
  Phone,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, Select } from '../../components/ui';
import { Avatar, MoreMenu, OrderStatusPill, Pagination, ResponsiveTable } from '../../components/admin/kit';
import { ORDER_STATUSES, statusLabel } from '../../lib/constants';
import { formatCurrency, phoneFmt } from '../../lib/format';

// Design: Admin_Ui/ClickMark24 Customer Dashboard.png

const PAGE_SIZE = 5;
const card = 'min-w-0 rounded-2xl bg-white/90 p-5 shadow-sm ring-1 ring-black/5';
const longDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTime = (iso) =>
  new Date(iso)
    .toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(' at', ',')
    .replace(/am|pm/, (m) => m.toUpperCase());

// Date on one line, time under it, so the order table stays narrow.
function DateTimeCell({ iso }) {
  const [date, time] = dateTime(iso).split(', ');
  return (
    <span className="flex items-start gap-2">
      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#7a2e14]" />
      <span>
        <span className="block whitespace-nowrap">{date}</span>
        <span className="block whitespace-nowrap text-sm text-slate-500">{time}</span>
      </span>
    </span>
  );
}

function EditCustomerModal({ customer, onClose, onSave }) {
  const [form, setForm] = useState({ name: customer.name, phone: customer.phone, email: customer.email || '' });
  const [errors, setErrors] = useState({});
  const save = () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter a name';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email';
    setErrors(errs);
    if (!Object.keys(errs).length) onSave({ name: form.name.trim(), email: form.email.trim() });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit customer"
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
        <Field label="Full name" error={errors.name}>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Mobile number" error={errors.phone} hint="The customer logs in with this number (OTP), so it can't be changed here.">
          <Input value={form.phone} disabled />
        </Field>
        <Field label="Email (optional)" error={errors.email}>
          <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function AddressModal({ address, onClose, onSave }) {
  const [form, setForm] = useState(address);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = () => {
    const errs = {};
    if (!form.line.trim()) errs.line = 'Enter the address';
    if (!form.city.trim()) errs.city = 'Enter the city';
    if (form.pincode && !/^\d{6}$/.test(form.pincode)) errs.pincode = '6 digits';
    setErrors(errs);
    if (!Object.keys(errs).length) {
      const line = form.line.trim();
      // The app shows house + area when they are set, so a changed address line replaces them.
      onSave({ ...form, ...(line !== address.line ? { house: '', area: '' } : {}), line, city: form.city.trim() });
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={address.id ? 'Edit address' : 'Add new address'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save address</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Label">
          <Select value={form.label} onChange={set('label')}>
            <option>Home</option>
            <option>Office</option>
            <option>Other</option>
          </Select>
        </Field>
        <Field label="Address" error={errors.line}>
          <Input value={form.line} onChange={set('line')} placeholder="House no., street, area" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="City" error={errors.city}>
            <Input value={form.city} onChange={set('city')} />
          </Field>
          <Field label="Pincode" error={errors.pincode}>
            <Input inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

export default function CustomerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { customers, orders, saveCustomer } = useData();
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState(null);
  const [removeAddress, setRemoveAddress] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const customer = customers.find((c) => c.id === id);
  const mine = useMemo(() => orders.filter((o) => o.customerId === id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [orders, id]);

  if (!customer) {
    return (
      <div className={card}>
        <EmptyState icon={User} title="Customer not found" />
        <p className="text-center">
          <Link to="/admin/customers" className="font-medium text-brand-600 hover:underline">
            Back to customers
          </Link>
        </p>
      </div>
    );
  }

  const active = customer.active !== false;
  const counted = mine.filter((o) => o.status !== 'Rejected' && o.status !== 'Cancelled');
  const spending = counted.reduce((s, o) => s + o.total, 0);
  const avg = counted.length ? spending / counted.length : 0;
  const addresses = customer.addresses || [];

  const q = query.trim().toLowerCase();
  const filtered = mine.filter((o) => (!q || o.id.toLowerCase().includes(q)) && (status === 'all' || o.status === status));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const saveAddresses = (list) => saveCustomer({ id: customer.id, addresses: list });
  const onSaveAddress = async (a) => {
    const saved = await saveAddresses(a.id ? addresses.map((x) => (x.id === a.id ? a : x)) : [...addresses, { ...a, id: `a-${Date.now()}` }]);
    if (saved) setAddress(null);
  };
  const makeDefault = (a) => saveAddresses([a, ...addresses.filter((x) => x.id !== a.id)]);

  const infoItems = [
    { icon: User, label: 'Full Name', value: customer.name },
    { icon: Phone, label: 'Mobile Number', value: phoneFmt(customer.phone) },
    { icon: Mail, label: 'Email Address', value: customer.email || '—' },
    { icon: CalendarDays, label: 'Registration Date', value: longDate(customer.joinedAt) },
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
      {/* Profile column */}
      <div className="space-y-4">
        <section className={`${card} bg-gradient-to-b from-[#fdf0e6] to-white text-center`}>
          <div className="relative mx-auto w-fit">
            <Avatar name={customer.name} seed={customer.id} className="h-36 w-36 text-5xl ring-4 ring-white" />
            <span className={`absolute bottom-3 right-2 h-7 w-7 rounded-full ring-4 ring-white ${active ? 'bg-green-500' : 'bg-slate-400'}`} />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-slate-900">{customer.name}</h2>
          <div className="mt-3 space-y-2 text-left text-[16px] text-slate-800">
            <a href={`tel:${customer.phone}`} className="flex items-center gap-3 hover:text-brand-600">
              <Phone className="h-5 w-5 text-[#7a2e14]" /> {phoneFmt(customer.phone)}
            </a>
            {customer.email && (
              <p className="flex items-center gap-3 break-all">
                <Mail className="h-5 w-5 shrink-0 text-[#7a2e14]" /> {customer.email}
              </p>
            )}
            <p className="flex items-center gap-3">
              <CalendarDays className="h-5 w-5 text-[#7a2e14]" /> Joined on {longDate(customer.joinedAt)}
            </p>
          </div>
          <label className="relative mt-4 block">
            <span className={`pointer-events-none absolute left-4 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full ${active ? 'bg-green-600' : 'bg-slate-500'}`} />
            <select
              value={active ? 'active' : 'inactive'}
              onChange={(e) => saveCustomer({ id: customer.id, active: e.target.value === 'active' })}
              className={`w-full appearance-none rounded-xl py-2.5 pl-10 pr-10 text-[17px] font-semibold focus:outline-none focus:ring-2 focus:ring-accent-500 ${active ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-700'}`}
              aria-label="Account status"
            >
              <option value="active">Active Account</option>
              <option value="inactive">Inactive Account</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2" />
          </label>
        </section>

        {[
          { icon: ShoppingBag, label: 'Total Orders', value: mine.length },
          { icon: IndianRupee, label: 'Total Spending', value: formatCurrency(spending) },
          { icon: Percent, label: 'Avg. Order Value', value: `₹${avg.toFixed(2)}` },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#fdf0e6] to-white p-4 shadow-sm ring-1 ring-black/5">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fbe3d3] text-[#e0552c]">
              <Icon className="h-7 w-7" />
            </span>
            <div>
              <p className="text-slate-700">{label}</p>
              <p className="text-3xl font-bold text-slate-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main column */}
      <div className="min-w-0 space-y-5">
        <section className={card}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-bold text-[#3a1605]">
              <Info className="h-7 w-7" strokeWidth={1.8} /> Customer Information
            </h2>
            <button onClick={() => setEditing(true)} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-semibold text-[#7a2e14] ring-1 ring-[#e3b597] hover:bg-[#fdf6ef]">
              <Pencil className="h-4 w-4" /> Edit Customer
            </button>
          </div>
          <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 2xl:grid-cols-4 2xl:divide-x 2xl:divide-slate-200">
            {infoItems.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex min-w-0 items-center gap-3 2xl:pl-4 2xl:first:pl-0">
                <Icon className="h-6 w-6 shrink-0 text-slate-700" strokeWidth={1.8} />
                <div className="min-w-0">
                  <p className="text-sm text-slate-600">{label}</p>
                  <p className="break-all text-[17px] font-medium leading-snug text-slate-900">
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={card}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-bold text-[#3a1605]">
              <MapPin className="h-7 w-7" strokeWidth={1.8} /> Saved Addresses ({addresses.length})
            </h2>
            <button
              onClick={() => setAddress({ label: addresses.length ? 'Office' : 'Home', line: '', city: 'Noida', pincode: '' })}
              className="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-5 w-5" /> Add New Address
            </button>
          </div>
          {addresses.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-slate-600">No saved addresses yet.</p>
          ) : (
            <ul className="space-y-3">
              {addresses.map((a, i) => {
                const Icon = a.label === 'Office' ? Building2 : a.label === 'Home' ? Home : MapPin;
                return (
                  <li key={a.id || i} className={`flex items-center gap-4 rounded-xl p-3 ring-1 ${i === 0 ? 'bg-green-50/70 ring-green-200' : 'ring-slate-200'}`}>
                    <Icon className="mx-2 h-9 w-9 shrink-0 text-slate-700" strokeWidth={1.4} />
                    {i === 0 && <span className="rounded-md bg-green-700 px-2 py-0.5 text-sm font-semibold text-white">Default</span>}
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-bold text-slate-900">{a.label}</p>
                      <p className="text-slate-800">
                        {a.line}, {a.city}
                        {a.pincode && ` - ${a.pincode}`}
                      </p>
                    </div>
                    <button onClick={() => setAddress(a)} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-medium text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
                      <Pencil className="h-4 w-4" /> Edit
                    </button>
                    <MoreMenu
                      label={`More actions for ${a.label} address`}
                      items={[
                        i > 0 && { label: 'Set as default', icon: Star, onClick: () => makeDefault(a) },
                        {
                          label: 'Open in Maps',
                          icon: MapPin,
                          href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.line}, ${a.city} ${a.pincode || ''}`)}`,
                        },
                        { label: 'Delete address', icon: Trash2, danger: true, onClick: () => setRemoveAddress(a) },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={card}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-bold text-[#3a1605]">
              <Package className="h-7 w-7" strokeWidth={1.8} /> Order History ({mine.length} Orders)
            </h2>
            <div className="flex flex-wrap gap-3">
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by Order ID..."
                className="w-64 rounded-xl bg-white px-4 py-2 ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
              />
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl bg-white px-4 py-2 ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
                aria-label="Filter orders by status"
              >
                <option value="all">All Orders</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={ShoppingBag} title={mine.length ? 'No orders match' : 'No orders yet'} />
          ) : (
            <ResponsiveTable className="min-w-full text-[15px]">
                <thead>
                  <tr className="bg-slate-100 text-left text-slate-900">
                    <th className="hidden rounded-l-lg px-3 py-2.5 font-semibold 2xl:table-cell">#</th>
                    <th className="rounded-l-lg px-3 py-2.5 font-semibold 2xl:rounded-none">Order ID</th>
                    <th className="px-3 py-2.5 font-semibold">Order Date</th>
                    <th className="px-3 py-2.5 font-semibold">Items</th>
                    <th className="px-3 py-2.5 font-semibold">Amount</th>
                    <th className="px-3 py-2.5 font-semibold">Payment</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="rounded-r-lg px-3 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((o, i) => (
                    <tr key={o.id}>
                      <td className="hidden px-3 py-2.5 2xl:table-cell">{(current - 1) * PAGE_SIZE + i + 1}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-bold text-slate-900">#{o.id}</td>
                      <td className="px-3 py-2.5">
                        <DateTimeCell iso={o.createdAt} />
                      </td>
                      <td className="max-w-32 truncate px-3 py-2.5 2xl:max-w-64" title={o.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}>
                        {o.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                      </td>
                      <td className="px-3 py-2.5 text-base font-bold">{formatCurrency(o.total)}</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md bg-[#fde8c8] px-2.5 py-0.5 text-sm font-semibold text-[#7a2e14]">{o.paymentMethod}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <OrderStatusPill status={o.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button onClick={() => navigate(`/admin/orders/${o.id}`)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium hover:bg-slate-100">
                          <Eye className="h-5 w-5" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
          )}
          {filtered.length > 0 && (
            <div className="mt-4">
              <Pagination page={current} pages={pages} total={filtered.length} pageSize={PAGE_SIZE} noun="orders" onPage={setPage} />
            </div>
          )}
        </section>
      </div>

      {editing && (
        <EditCustomerModal
          customer={customer}
          onClose={() => setEditing(false)}
          onSave={async (c) => {
            if (await saveCustomer({ id: customer.id, ...c })) setEditing(false);
          }}
        />
      )}
      {address && <AddressModal address={address} onClose={() => setAddress(null)} onSave={onSaveAddress} />}
      <ConfirmDialog
        open={!!removeAddress}
        onClose={() => setRemoveAddress(null)}
        title="Delete address"
        message={`Delete the ${removeAddress?.label} address? Past orders keep their delivery address.`}
        onConfirm={() => saveAddresses(addresses.filter((x) => x !== removeAddress))}
      />
    </div>
  );
}
