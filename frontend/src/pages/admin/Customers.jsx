import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, CalendarCheck, CalendarDays, CircleCheck, Eye, MoreVertical, Phone, UserCheck, UserPlus, Users, UserX } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { EmptyState } from '../../components/ui';
import { BigStat, Pagination, SearchBox, SelectBox, tableCard, theadRow } from '../../components/admin/kit';
import { formatCurrency } from '../../lib/format';

// Design: Admin_Ui/Warm Chai Customer Management Dashboard.png

const PAGE_SIZE = 8;
const DAY = 24 * 60 * 60 * 1000;

const PERIODS = {
  all: { label: 'All Time', days: Infinity },
  week: { label: 'Joined this week', days: 7 },
  month: { label: 'Joined this month', days: 30 },
  quarter: { label: 'Joined in 3 months', days: 90 },
};

const SORTS = {
  newest: { label: 'Sort: Newest', fn: (a, b) => new Date(b.joinedAt) - new Date(a.joinedAt) },
  oldest: { label: 'Sort: Oldest', fn: (a, b) => new Date(a.joinedAt) - new Date(b.joinedAt) },
  orders: { label: 'Sort: Most Orders', fn: (a, b) => b.orderCount - a.orderCount },
  spending: { label: 'Sort: Top Spending', fn: (a, b) => b.spending - a.spending },
  name: { label: 'Sort: Name (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
};

const AVATAR_TONES = ['bg-[#fbe3d3] text-[#7a2e14]', 'bg-amber-100 text-amber-800', 'bg-orange-100 text-orange-800', 'bg-rose-100 text-rose-800', 'bg-yellow-100 text-yellow-800'];

const initials = (name) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

const joined = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const phoneFmt = (p) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`;

function RowMenu({ customer, onView, onToggle }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="rounded-xl p-2.5 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50" aria-label={`More actions for ${customer.name}`} aria-expanded={open}>
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl bg-white py-1 text-left shadow-lg ring-1 ring-black/10">
          <button onClick={onView} className="flex w-full items-center gap-2 px-4 py-2 hover:bg-slate-50">
            <Eye className="h-4 w-4" /> View details
          </button>
          <a href={`tel:${customer.phone}`} className="flex items-center gap-2 px-4 py-2 hover:bg-slate-50">
            <Phone className="h-4 w-4" /> Call customer
          </a>
          <button
            onClick={() => {
              onToggle();
              setOpen(false);
            }}
            className={`flex w-full items-center gap-2 px-4 py-2 hover:bg-slate-50 ${customer.active ? 'text-rose-600' : 'text-green-700'}`}
          >
            {customer.active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
            {customer.active ? 'Mark inactive' : 'Mark active'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Customers() {
  const { customers, orders, saveCustomer } = useData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  // Order count and spending (cancelled / rejected orders are not counted as spending).
  const enriched = useMemo(
    () =>
      customers.map((c) => {
        const mine = orders.filter((o) => o.customerId === c.id);
        return {
          ...c,
          active: c.active !== false,
          orderCount: mine.length,
          spending: mine.filter((o) => o.status !== 'Rejected' && o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0),
        };
      }),
    [customers, orders],
  );

  const ageDays = (c) => (now - new Date(c.joinedAt)) / DAY;
  const newThisMonth = enriched.filter((c) => ageDays(c) <= 30);
  const newThisWeek = enriched.filter((c) => ageDays(c) <= 7);
  const activeCount = enriched.filter((c) => c.active).length;
  const activePct = enriched.length ? `${((activeCount / enriched.length) * 100).toFixed(1)}%` : null;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return enriched
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.includes(digits)))
      .filter((c) => (now - new Date(c.joinedAt)) / DAY <= PERIODS[period].days)
      .filter((c) => status === 'all' || (status === 'active' ? c.active : status === 'inactive' ? !c.active : status === 'repeat' ? c.orderCount > 1 : c.orderCount === 0))
      .sort(SORTS[sort].fn);
  }, [enriched, query, period, status, sort, now]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <BigStat label="Total Customers" value={enriched.length.toLocaleString('en-IN')} trend={newThisMonth.length} icon={Users} tone="bg-[#fbe3d3] text-[#d9662a]" bg="from-[#fdf0e6] to-white" />
        <BigStat label="New Customers" value={newThisMonth.length} trend={newThisWeek.length} icon={UserPlus} tone="bg-green-100 text-green-600" bg="from-green-50 to-white" />
        <BigStat label="Active Customers" value={activeCount.toLocaleString('en-IN')} badge={activePct} icon={CircleCheck} tone="bg-rose-100 text-rose-500" bg="from-rose-50 to-white" />
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_0.9fr]">
        <div className="md:col-span-3 xl:col-span-1">
          <SearchBox value={query} onChange={resetPage(setQuery)} placeholder="Search by name or mobile number..." />
        </div>
        <SelectBox icon={CalendarDays} value={period} onChange={resetPage(setPeriod)} label="Filter by joined date">
          {Object.entries(PERIODS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </SelectBox>
        <SelectBox icon={Users} value={status} onChange={resetPage(setStatus)} label="Filter customers">
          <option value="all">All Customers</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="repeat">Repeat buyers</option>
          <option value="none">No orders yet</option>
        </SelectBox>
        <SelectBox icon={ArrowUpDown} value={sort} onChange={setSort} label="Sort customers">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </SelectBox>
      </div>

      <div className={tableCard}>
        {visible.length === 0 ? (
          <EmptyState icon={Users} title="No customers found" text="Customers appear here after they sign up in the app." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[16px]">
              <thead>
                <tr className={theadRow}>
                  <th className="rounded-l-xl px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Mobile Number</th>
                  <th className="px-4 py-3 font-semibold">Total Orders</th>
                  <th className="px-4 py-3 font-semibold">Total Spending</th>
                  <th className="px-4 py-3 font-semibold">Joined Date</th>
                  <th className="px-4 py-3 text-center font-semibold">Status</th>
                  <th className="rounded-r-xl px-4 py-3 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((c, i) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 text-slate-800">{(current - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="px-4 py-2.5">
                      <button onClick={() => navigate(`/admin/customers/${c.id}`)} className="flex items-center gap-3 text-left">
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_TONES[Number(c.id.replace(/\D/g, '')) % AVATAR_TONES.length]}`}>
                          {initials(c.name)}
                        </span>
                        <span className="whitespace-nowrap font-bold text-slate-900 hover:text-brand-600">{c.name}</span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-800">{phoneFmt(c.phone)}</td>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2 text-lg font-bold text-slate-900">
                        <CalendarCheck className="h-5 w-5 text-[#e0552c]" /> {c.orderCount}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-lg font-bold text-slate-900">{formatCurrency(c.spending)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="flex items-center gap-2 text-slate-800">
                        <CalendarDays className="h-5 w-5" /> {joined(c.joinedAt)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`inline-flex items-center gap-2 rounded-lg px-3 py-1 font-semibold ${c.active ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-700'}`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${c.active ? 'bg-green-600' : 'bg-slate-600'}`} />
                        {c.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="flex justify-center gap-2">
                        <button onClick={() => navigate(`/admin/customers/${c.id}`)} className="rounded-xl bg-[#fdf0e1] p-2.5 text-slate-900 ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]" aria-label={`View ${c.name}`}>
                          <Eye className="h-5 w-5" />
                        </button>
                        <RowMenu customer={c} onView={() => navigate(`/admin/customers/${c.id}`)} onToggle={() => saveCustomer({ id: c.id, active: !c.active })} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={current} pages={pages} total={rows.length} pageSize={PAGE_SIZE} noun="customers" onPage={setPage} />
    </div>
  );
}
