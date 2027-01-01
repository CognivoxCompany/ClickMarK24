import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Clock, Flame, Mail, MapPin, MessageCircle, Package, Pencil, Phone, Plus, Store, Trash2, UserCog, XCircle } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, Toggle } from '../../components/ui';
import { Avatar, BigStat, SearchBox, SelectBox, SetupLinkModal, tableCard, theadRow, ResponsiveTable } from '../../components/admin/kit';
import { useAdminApi } from '../../lib/useAdminApi';
import { formatCurrency, phoneFmt } from '../../lib/format';

// Admin → Vendors: shops / partners selling their own products through Click Mart 24 (they use the
// Click Mart 24 Vendor app). It loads its own data: /api/admin/vendors and /api/admin/products/:id/status.

const EMPTY = { name: '', shopName: '', phone: '', email: '', area: '', active: true, commissionPercent: null, password: '' };

const APPROVAL = {
  approved: { label: 'Approved', cls: 'bg-green-100 text-green-700' },
  pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700' },
  rejected: { label: 'Rejected', cls: 'bg-rose-100 text-rose-700' },
};

function VendorModal({ vendor, defaultRate, onClose, onSave }) {
  const [form, setForm] = useState({ ...vendor, commission: vendor.commissionPercent ?? '', password: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    const errs = {};
    const email = form.email.trim().toLowerCase();
    if (form.name.trim().length < 2) errs.name = 'Name is required';
    if (form.shopName.trim().length < 2) errs.shopName = 'Shop name is required';
    if (!/^\d{10}$/.test(form.phone)) errs.phone = 'Enter a 10-digit mobile number';
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Enter a valid email';
    if (form.commission !== '' && !(Number(form.commission) >= 0 && Number(form.commission) <= 100)) errs.commission = '0 to 100';
    if (form.password && form.password.length < 8) errs.password = 'At least 8 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await onSave({ ...form, name: form.name.trim(), shopName: form.shopName.trim(), email, area: form.area.trim(), commissionPercent: form.commission === '' ? null : Number(form.commission) });
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={form.id ? 'Edit vendor' : 'Add new vendor'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {form.id ? 'Save changes' : 'Add vendor'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errors.form && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{errors.form}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shop / business name" error={errors.shopName}>
            <Input value={form.shopName} onChange={set('shopName')} autoFocus />
          </Field>
          <Field label="Owner name" error={errors.name}>
            <Input value={form.name} onChange={set('name')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" error={errors.phone}>
            <Input inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="Area">
            <Input value={form.area} onChange={set('area')} placeholder="e.g. Sector 62" />
          </Field>
        </div>
        <Field label="Email (used to log in to the Vendor app)" error={errors.email}>
          <Input type="email" value={form.email} onChange={set('email')} disabled={Boolean(form.id && form.loginCreated)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Commission (%)" error={errors.commission} hint={`Empty = default rate (${defaultRate}%), set in Settings`}>
            <Input
              inputMode="decimal"
              value={form.commission}
              onChange={(e) => setForm({ ...form, commission: e.target.value.replace(/[^\d.]/g, '') })}
              placeholder={String(defaultRate)}
            />
          </Field>
          {!form.id && (
            <Field label="Login password (optional)" error={errors.password} hint="With a password the vendor login is created now">
              <Input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="8+ characters" />
            </Field>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Active (products shown to customers)</span>
          <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" />
        </div>
      </div>
    </Modal>
  );
}

// The vendor's products, each with an on / off switch.
function VendorProducts({ vendorId, api, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api(`/api/admin/vendors/${vendorId}`).then(setData, (e) => setError(e.message)), [api, vendorId]);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (p) => {
    try {
      await api(`/api/admin/products/${p.id}/status`, { method: 'PATCH', body: { active: !p.active } });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Modal open onClose={onClose} size="lg" title={data ? `${data.shopName || data.name}: products` : 'Products'} footer={<Button onClick={onClose}>Close</Button>}>
      {error && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {!data ? (
        <p className="text-slate-500">Loading…</p>
      ) : data.products.length === 0 ? (
        <EmptyState icon={Package} title="No products yet" text="Products this vendor adds in the Vendor app show up here." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.products.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              {p.image ? (
                <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                  <Package className="h-5 w-5 text-slate-400" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{p.name}</p>
                <p className="text-sm text-slate-600">
                  {formatCurrency(p.price)} · {p.available ? 'In stock' : 'Out of stock'}
                  {p.disabledByAdmin && <span className="ml-1 text-rose-600">· switched off by admin</span>}
                </p>
              </div>
              <Toggle checked={p.active} onChange={() => toggle(p)} label={`Show ${p.name} to customers`} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function Vendors() {
  const { call: api } = useAdminApi();
  const { settings } = useData();
  const [vendors, setVendors] = useState([]);
  const [stats, setStats] = useState({ approved: 0, pending: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [productsOf, setProductsOf] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [loginFor, setLoginFor] = useState(null);
  const [setupLink, setSetupLink] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await api('/api/admin/vendors');
      setVendors(r.items);
      setStats(r.stats);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn) => {
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return vendors
      .filter((v) => !q || v.name.toLowerCase().includes(q) || v.shopName.toLowerCase().includes(q) || v.email.includes(q) || (digits && v.phone.includes(digits)))
      .filter((v) => filter === 'all' || (filter === 'inactive' ? !v.active : v.approval === filter));
  }, [vendors, query, filter]);

  const save = async (v) => {
    const body = { name: v.name, shopName: v.shopName, phone: v.phone, area: v.area, active: v.active, commissionPercent: v.commissionPercent, ...(v.loginCreated ? {} : { email: v.email }) };
    if (v.id) await api(`/api/admin/vendors/${v.id}`, { method: 'PUT', body });
    else {
      const added = await api('/api/admin/vendors', { method: 'POST', body: { ...body, email: v.email } });
      if (v.password) {
        try {
          await api(`/api/admin/vendors/${added.id}/create-login`, { method: 'POST', body: { password: v.password } });
        } catch (e) {
          // The vendor is saved; only the login is missing. "Create Login" in the list tries again.
          setEditing(null);
          await load();
          setError(`${v.shopName} was added, but the login was not created: ${e.message}`);
          return;
        }
      }
    }
    setEditing(null);
    await load();
  };

  const createLogin = (v) =>
    run(async () => {
      const r = await api(`/api/admin/vendors/${v.id}/create-login`, { method: 'POST' });
      setSetupLink({ vendor: v, link: r.passwordSetupLink });
    });

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-center">
        <BigStat label="Approved Vendors" value={stats.approved} icon={Store} tone="bg-[#fbe3d3] text-[#d9662a]" bg="from-[#fdf0e6] to-white" />
        <BigStat label="Waiting for Approval" value={stats.pending} icon={Clock} tone="bg-amber-100 text-amber-600" bg="from-amber-50 to-white" />
        <BigStat label="Switched Off" value={vendors.filter((v) => !v.active).length} icon={XCircle} tone="bg-rose-100 text-rose-500" bg="from-rose-50 to-white" />
        <button
          onClick={() => setEditing(EMPTY)}
          className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-7 py-4 text-lg font-semibold text-white shadow-md hover:bg-brand-700"
        >
          <Plus className="h-6 w-6" /> Add New Vendor
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.7fr_1fr]">
        <SearchBox value={query} onChange={setQuery} placeholder="Search by shop, owner, mobile or email..." />
        <SelectBox icon={UserCog} value={filter} onChange={setFilter} label="Filter vendors">
          <option value="all">All Vendors</option>
          <option value="pending">Waiting for approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="inactive">Switched off</option>
        </SelectBox>
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">{error}</p>}

      <div className={tableCard}>
        {loading ? (
          <p className="p-6 text-slate-500">Loading vendors…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={Store} title="No vendors found" text="Add a vendor, or change the search or filter." />
        ) : (
          <ResponsiveTable className="min-w-full text-body">
            <thead>
              <tr className={theadRow}>
                <th className="rounded-l-xl px-3 py-3 font-semibold">Vendor</th>
                <th className="px-3 py-3 font-semibold">Contact</th>
                <th className="px-2 py-3 text-center font-semibold">Products</th>
                <th className="px-2 py-3 text-center font-semibold">Orders</th>
                <th className="px-2 py-3 text-center font-semibold">Commission</th>
                <th className="px-2 py-3 text-center font-semibold">Approval</th>
                <th className="px-2 py-3 text-center font-semibold">Status</th>
                <th className="px-2 py-3 text-center font-semibold">Login</th>
                <th className="rounded-r-xl px-2 py-3 text-center font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/60">
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={v.shopName || v.name} seed={v.id} className="h-11 w-11" />
                      <div className="min-w-0 lg:min-w-40">
                        <p className="font-bold text-slate-900">{v.shopName || '—'}</p>
                        <p className="text-sm text-slate-600">{v.name}</p>
                        <p className="whitespace-nowrap text-xs text-slate-500">Vendor ID: {v.id}</p>
                        {v.area && (
                          <p className="flex items-center gap-1 text-sm text-slate-600">
                            <MapPin className="h-3.5 w-3.5 fill-[#7a2e14] text-white" /> {v.area}
                          </p>
                        )}
                        {v.note && v.approval === 'pending' && <p className="mt-1 max-w-xs text-sm italic text-slate-500">“{v.note}”</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-sm">
                    <a href={`tel:${v.phone}`} className="flex items-center gap-2 whitespace-nowrap hover:text-brand-600">
                      <Phone className="h-4 w-4 text-[#7a2e14]" /> {phoneFmt(v.phone)}
                    </a>
                    <span className="mt-1 flex items-center gap-2 [overflow-wrap:anywhere]">
                      <Mail className="h-4 w-4 shrink-0 text-[#7a2e14]" /> {v.email}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <button
                      onClick={() => setProductsOf(v.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#fdf0e1] px-2.5 py-1 font-bold text-slate-900 hover:bg-[#fbe5cc]"
                      title="See and switch products"
                    >
                      <Package className="h-4 w-4 text-[#7a2e14]" /> {v.activeProductCount}/{v.productCount}
                    </button>
                  </td>
                  <td className="px-2 py-2.5 text-center font-semibold">
                    {v.orderCount}
                    {v.openOrderCount > 0 && <span className="block text-xs font-normal text-slate-500">{v.openOrderCount} open</span>}
                  </td>
                  <td className="px-2 py-2.5 text-center text-sm">
                    <span className="font-bold text-slate-900">{v.commissionRate ?? 0}%</span>
                    {v.commissionPercent == null && <span className="text-slate-500"> default</span>}
                    {v.earnings?.sales > 0 && (
                      <span className="mt-0.5 block whitespace-nowrap text-xs text-slate-600" title="From delivered orders">
                        Sales {formatCurrency(v.earnings.sales)}
                        <br />
                        Commission {formatCurrency(v.earnings.commission)}
                        <br />
                        To pay {formatCurrency(v.earnings.payable)}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <span className={`inline-block rounded-lg px-3 py-1 text-sm font-semibold ${APPROVAL[v.approval]?.cls || ''}`}>{APPROVAL[v.approval]?.label || v.approval}</span>
                    {v.approval !== 'approved' && (
                      <span className="mt-1.5 flex justify-center gap-1.5">
                        <button onClick={() => run(() => api(`/api/admin/vendors/${v.id}/approval`, { method: 'PATCH', body: { approval: 'approved' } }))} className="rounded-lg bg-green-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-700">
                          Approve
                        </button>
                        {v.approval === 'pending' && (
                          <button onClick={() => run(() => api(`/api/admin/vendors/${v.id}/approval`, { method: 'PATCH', body: { approval: 'rejected' } }))} className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-100 hover:bg-rose-100">
                            Reject
                          </button>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <button
                      onClick={() => run(() => api(`/api/admin/vendors/${v.id}/status`, { method: 'PATCH', body: { active: !v.active } }))}
                      title={v.active ? 'Switch off: hides all its products' : 'Switch on'}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-1 font-semibold ${v.active ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-700'}`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${v.active ? 'bg-green-600' : 'bg-slate-600'}`} />
                      {v.active ? 'On' : 'Off'}
                    </button>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    {v.loginCreated ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-green-50 px-3 py-1 font-semibold text-green-800">
                        <CircleCheck className="h-4 w-4" /> Created
                        <button onClick={() => createLogin(v)} className="font-medium underline" title="Get a link to set a new password">
                          New link
                        </button>
                      </span>
                    ) : v.approval === 'approved' ? (
                      <button onClick={() => setLoginFor(v)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#fdf0e1] px-3 py-1 font-semibold text-[#7a2e14] ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]">
                        <Flame className="h-4 w-4 fill-amber-400 text-orange-500" /> Create Login
                      </button>
                    ) : (
                      <span className="text-sm text-slate-500">After approval</span>
                    )}
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="flex justify-center gap-1">
                      <Link to="/admin/support" state={{ chatWith: { id: v.id, role: 'vendor', name: v.name, shopName: v.shopName, phone: v.phone, email: v.email } }} className="rounded-xl bg-white p-2 text-green-700 shadow-sm ring-1 ring-[#f3d9bf] hover:bg-green-50" aria-label={`Chat with ${v.shopName}`}>
                        <MessageCircle className="h-5 w-5" />
                      </Link>
                      <button onClick={() => setEditing(v)} className="rounded-xl bg-white p-2 text-[#c2410c] shadow-sm ring-1 ring-[#f3d9bf] hover:bg-[#fdf6ef]" aria-label={`Edit ${v.shopName}`}>
                        <Pencil className="h-5 w-5" />
                      </button>
                      <button onClick={() => setToDelete(v)} className="rounded-xl bg-rose-50 p-2 text-rose-600 ring-1 ring-rose-100 hover:bg-rose-100" aria-label={`Delete ${v.shopName}`}>
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        )}
      </div>

      {editing && <VendorModal vendor={editing} defaultRate={settings.commissionPercent ?? 0} onClose={() => setEditing(null)} onSave={save} />}
      {productsOf && (
        <VendorProducts
          vendorId={productsOf}
          api={api}
          onClose={() => {
            setProductsOf(null);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={!!loginFor}
        onClose={() => setLoginFor(null)}
        title="Create login"
        confirmLabel="Create login"
        danger={false}
        message={`Create a Vendor app login for ${loginFor?.shopName} (${loginFor?.email})? You'll get a password-setup link to send to the vendor.`}
        onConfirm={() => createLogin(loginFor)}
      />

      {setupLink && (
        <SetupLinkModal name={setupLink.vendor.name} email={setupLink.vendor.email} app="Click Mart 24 Vendor app" link={setupLink.link} onClose={() => setSetupLink(null)} />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete vendor"
        message={
          toDelete?.productCount || toDelete?.orderCount
            ? `${toDelete?.shopName} has products or orders, so it can't be deleted. Switch it off instead to hide its products.`
            : `Delete ${toDelete?.shopName}? Their login is removed too.`
        }
        onConfirm={() => run(() => api(`/api/admin/vendors/${toDelete.id}`, { method: 'DELETE' }))}
      />
    </div>
  );
}
