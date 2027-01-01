import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Flame, Mail, MapPin, MessageCircle, Package, Pencil, Phone, Plus, Trash2, UserCog, Users, XCircle } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, Toggle } from '../../components/ui';
import { Avatar, BigStat, Pagination, SearchBox, SelectBox, SetupLinkModal, tableCard, theadRow, ResponsiveTable } from '../../components/admin/kit';
import { formatCurrency, phoneFmt } from '../../lib/format';
import { ACTIVE_STATUSES } from '../../lib/constants';

// Design: Admin_Ui/ClickMark24 Delivery Staff Dashboard.png

const PAGE_SIZE = 8;
const EMPTY = { name: '', phone: '', email: '', area: '', active: true };
const MONTH = 30 * 24 * 60 * 60 * 1000;

function StaffModal({ person, staff, onClose, onSave }) {
  const [form, setForm] = useState(person);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = () => {
    const errs = {};
    const email = form.email.trim().toLowerCase();
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!/^\d{10}$/.test(form.phone)) errs.phone = 'Enter a 10-digit mobile number';
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Enter a valid email';
    else if (staff.some((d) => d.email === email && d.id !== form.id)) errs.email = 'Another staff member uses this email';
    setErrors(errs);
    if (!Object.keys(errs).length) onSave({ ...form, name: form.name.trim(), email, area: form.area.trim() });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={form.id ? 'Edit delivery person' : 'Add new delivery person'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{form.id ? 'Save changes' : 'Add delivery person'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Full name" error={errors.name}>
          <Input value={form.name} onChange={set('name')} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" error={errors.phone}>
            <Input inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="Area">
            <Input value={form.area} onChange={set('area')} placeholder="e.g. Sector 62" />
          </Field>
        </div>
        <Field label="Email (used to log in)" error={errors.email}>
          <Input type="email" value={form.email} onChange={set('email')} disabled={Boolean(form.id && form.loginCreated)} />
        </Field>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Active (can log in and get orders)</span>
          <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" />
        </div>
      </div>
    </Modal>
  );
}

export default function DeliveryStaff() {
  const { deliveryStaff, orders, saveDeliveryPerson, createDeliveryLogin, deleteDeliveryPerson } = useData();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [area, setArea] = useState('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [loginFor, setLoginFor] = useState(null);
  const [setupLink, setSetupLink] = useState(null); // { person, link }
  const [now] = useState(() => Date.now());

  const staff = useMemo(
    () =>
      deliveryStaff.map((d) => {
        const mine = orders.filter((o) => o.deliveryPersonId === d.id);
        return { ...d, assigned: mine.filter((o) => ACTIVE_STATUSES.includes(o.status)).length, completed: mine.filter((o) => o.status === 'Delivered').length };
      }),
    [deliveryStaff, orders],
  );

  const areas = [...new Set(staff.map((d) => d.area).filter(Boolean))].sort();
  const activeCount = staff.filter((d) => d.active).length;
  const joinedRecently = staff.filter((d) => now - new Date(d.joinedAt) < MONTH);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return staff
      .filter((d) => !q || d.name.toLowerCase().includes(q) || d.email.includes(q) || (digits && d.phone.includes(digits)))
      .filter((d) => status === 'all' || (status === 'active' ? d.active : status === 'inactive' ? !d.active : !d.loginCreated))
      .filter((d) => area === 'all' || d.area === area)
      .sort((a, b) => Number(b.active) - Number(a.active) || b.completed - a.completed);
  }, [staff, query, status, area]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-center">
        <BigStat label="Total Delivery Staff" value={staff.length} trend={joinedRecently.length} icon={Users} tone="bg-[#fbe3d3] text-[#d9662a]" bg="from-[#fdf0e6] to-white" />
        <BigStat label="Active Staff" value={activeCount} trend={joinedRecently.filter((d) => d.active).length} icon={CircleCheck} tone="bg-green-100 text-green-600" bg="from-green-50 to-white" />
        <BigStat label="Inactive Staff" value={staff.length - activeCount} icon={XCircle} tone="bg-rose-100 text-rose-500" bg="from-rose-50 to-white" />
        <button
          onClick={() => setEditing(EMPTY)}
          className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-7 py-4 text-lg font-semibold text-white shadow-md hover:bg-brand-700"
        >
          <Plus className="h-6 w-6" /> Add New Delivery Person
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.7fr_1fr_1fr]">
        <div className="md:col-span-2 xl:col-span-1">
          <SearchBox value={query} onChange={resetPage(setQuery)} placeholder="Search by name, mobile or email..." />
        </div>
        <SelectBox icon={UserCog} value={status} onChange={resetPage(setStatus)} label="Filter by status">
          <option value="all">All Staff</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="nologin">Login not created</option>
        </SelectBox>
        <SelectBox icon={MapPin} value={area} onChange={resetPage(setArea)} label="Filter by area">
          <option value="all">All Areas</option>
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </SelectBox>
      </div>

      <div className={tableCard}>
        {visible.length === 0 ? (
          <EmptyState icon={Users} title="No delivery staff found" text="Change the search or filters, or add a delivery person." />
        ) : (
          <ResponsiveTable className="min-w-full text-body">
              <thead>
                <tr className={theadRow}>
                  <th className="rounded-l-xl px-3 py-3 font-semibold">#</th>
                  <th className="px-3 py-3 font-semibold">Delivery Staff</th>
                  <th className="px-3 py-3 font-semibold">Mobile Number</th>
                  <th className="hidden px-3 py-3 font-semibold 2xl:table-cell">Email Address</th>
                  <th className="px-3 py-3 text-center font-semibold leading-tight" data-label="Assigned">
                    Assigned
                    <br />
                    Orders
                  </th>
                  <th className="px-3 py-3 text-center font-semibold leading-tight" data-label="Completed">
                    Completed
                    <br />
                    Deliveries
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">Status</th>
                  <th className="px-3 py-3 text-center font-semibold">Firebase Login</th>
                  <th className="rounded-r-xl px-3 py-3 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((d, i) => (
                  <tr key={d.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5">{(current - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={d.name} seed={d.id} className="h-11 w-11" />
                        <div>
                          <p className="whitespace-nowrap font-bold text-slate-900">{d.name}</p>
                          <p className="flex items-center gap-1 text-sm text-slate-600">
                            <MapPin className="h-3.5 w-3.5 fill-[#7a2e14] text-white" /> {d.area || '—'}
                          </p>
                          <p className="hidden items-center gap-1 text-sm text-slate-600 lg:flex 2xl:hidden">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-[#7a2e14]" /> {d.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <a href={`tel:${d.phone}`} className="flex items-center gap-2 hover:text-brand-600">
                        <Phone className="h-4 w-4 text-[#7a2e14]" /> {phoneFmt(d.phone)}
                      </a>
                    </td>
                    <td className="hidden px-3 py-2.5 2xl:table-cell">
                      <span className="flex items-center gap-2 [overflow-wrap:anywhere]">
                        <Mail className="h-4 w-4 shrink-0 text-[#7a2e14]" /> {d.email}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#fdf0e1] px-2.5 py-1 font-bold text-slate-900">
                        <Package className="h-4 w-4 text-[#7a2e14]" /> {d.assigned}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <CircleCheck className="h-4 w-4 text-green-700" /> {d.completed}
                      </span>
                      {d.earnings > 0 && (
                        <span className="block whitespace-nowrap text-xs text-slate-600" title="Rider payout for delivered orders">
                          Earned {formatCurrency(d.earnings)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        onClick={() => saveDeliveryPerson({ id: d.id, active: !d.active })}
                        title={d.active ? 'Click to make inactive' : 'Click to make active'}
                        className={`inline-flex items-center gap-2 rounded-lg px-3 py-1 font-semibold ${d.active ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-700'}`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${d.active ? 'bg-green-600' : 'bg-slate-600'}`} />
                        {d.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {d.loginCreated !== false ? (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-green-50 px-3 py-1 font-semibold text-green-800">
                          <Flame className="h-4 w-4 fill-amber-400 text-orange-500" /> Login Created
                        </span>
                      ) : (
                        <button onClick={() => setLoginFor(d)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#fdf0e1] px-3 py-1 font-semibold text-[#7a2e14] ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]">
                          <Flame className="h-4 w-4 fill-amber-400 text-orange-500" /> Create Login
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="flex justify-center gap-2">
                        <Link to="/admin/support" state={{ chatWith: { id: d.id, role: 'delivery', name: d.name, phone: d.phone, email: d.email } }} className="rounded-xl bg-white p-2.5 text-green-700 shadow-sm ring-1 ring-[#f3d9bf] hover:bg-green-50" aria-label={`Chat with ${d.name}`}>
                        <MessageCircle className="h-5 w-5" />
                      </Link>
                        <button onClick={() => setEditing(d)} className="rounded-xl bg-white p-2.5 text-[#c2410c] shadow-sm ring-1 ring-[#f3d9bf] hover:bg-[#fdf6ef]" aria-label={`Edit ${d.name}`}>
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button onClick={() => setToDelete(d)} className="rounded-xl bg-rose-50 p-2.5 text-rose-600 ring-1 ring-rose-100 hover:bg-rose-100" aria-label={`Delete ${d.name}`}>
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

      <Pagination page={current} pages={pages} total={rows.length} pageSize={PAGE_SIZE} noun="delivery staff" onPage={setPage} />

      {editing && (
        <StaffModal
          person={editing}
          staff={deliveryStaff}
          onClose={() => setEditing(null)}
          onSave={async (p) => {
            if (await saveDeliveryPerson(p)) setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!loginFor}
        onClose={() => setLoginFor(null)}
        title="Create login"
        confirmLabel="Create login"
        danger={false}
        message={`Create a delivery login for ${loginFor?.name} (${loginFor?.email})? You'll get a password-setup link to send to them.`}
        onConfirm={async () => {
          const person = loginFor;
          const link = await createDeliveryLogin(person.id);
          if (link) setSetupLink({ person, link });
        }}
      />
      {setupLink && <SetupLinkModal name={setupLink.person.name} email={setupLink.person.email} app="delivery page" link={setupLink.link} onClose={() => setSetupLink(null)} />}

      {toDelete && toDelete.assigned > 0 ? (
        <Modal open onClose={() => setToDelete(null)} title="Cannot delete yet" footer={<Button onClick={() => setToDelete(null)}>OK</Button>}>
          <p className="text-slate-700">
            {toDelete.name} has {toDelete.assigned} order(s) in progress. Reassign those orders first, or mark them Inactive instead.
          </p>
        </Modal>
      ) : (
        <ConfirmDialog
          open={!!toDelete}
          onClose={() => setToDelete(null)}
          title="Delete delivery person"
          message={`Delete ${toDelete?.name}? They will no longer be able to log in. Past deliveries stay in order history.`}
          onConfirm={() => deleteDeliveryPerson(toDelete.id)}
        />
      )}
    </div>
  );
}
