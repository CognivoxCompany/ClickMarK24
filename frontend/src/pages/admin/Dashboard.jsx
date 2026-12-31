import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  BadgeCheck,
  BarChart3,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  Handshake,
  Layers,
  Package,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Zap,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Badge } from '../../components/ui';
import { formatCurrency, isToday, timeAgo } from '../../lib/format';
import { EarningsPanel, TodayPanel, TrendsPanel } from '../../components/admin/SalesPanels';
import { ResponsiveTable } from '../../components/admin/kit';

// Design: Admin_Ui/ClickMark24 Chai Admin Dashboard.png

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const panel = 'min-w-0 rounded-2xl bg-white/90 shadow-sm ring-1 ring-black/5';

function Trend({ value }) {
  if (value === null || !Number.isFinite(value)) return null;
  const up = value >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-sm font-semibold ${up ? 'bg-green-50 text-green-600' : 'bg-rose-50 text-rose-600'}`}>
      <Icon className="h-3.5 w-3.5" />
      {up ? '+' : ''}
      {value.toFixed(value % 1 === 0 ? 0 : 1)}%
    </span>
  );
}

const pct = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null);

function StatCard({ icon: Icon, tone, label, value, trend, highlight, to }) {
  return (
    <Link
      to={to}
      className={`flex min-w-0 items-start gap-3 rounded-2xl p-3.5 shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md ${
        highlight ? 'bg-[#fdf0e6] ring-[#f6dcc4]' : 'bg-white/90 ring-black/5'
      }`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-6 w-6" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] leading-tight text-slate-700">{label}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <p className="text-3xl font-bold text-slate-900">{value.toLocaleString('en-IN')}</p>
          {trend !== undefined && <Trend value={trend} />}
        </div>
      </div>
    </Link>
  );
}

function Donut({ segments, total }) {
  const r = 80;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 200 200" className="h-52 w-52 shrink-0 -rotate-90">
      <circle cx="100" cy="100" r={r} fill="none" stroke="#f1f5f9" strokeWidth="34" />
      {segments.map((s) => {
        const len = total ? (s.count / total) * c : 0;
        const el = <circle key={s.label} cx="100" cy="100" r={r} fill="none" stroke={s.color} strokeWidth="34" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
        offset += len;
        return el;
      })}
    </svg>
  );
}

function SalesChart({ days }) {
  const max = Math.max(...days.map((d) => d.amount), 1);
  const step = Math.ceil(max / 5 / 100) * 100 || 100;
  const top = step * 5;
  const ticks = [5, 4, 3, 2, 1, 0].map((i) => i * step);
  const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0)}K` : n);

  return (
    <div className="mt-4 flex h-48 gap-2">
      <div className="flex flex-col justify-between pb-6 text-right text-xs text-slate-500">
        {ticks.map((t) => (
          <span key={t}>{fmt(t)}</span>
        ))}
      </div>
      <div className="relative flex-1">
        <div className="absolute inset-x-0 bottom-6 top-2 flex flex-col justify-between">
          {ticks.map((t) => (
            <div key={t} className="border-t border-dashed border-slate-200" />
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 top-2 flex items-end gap-2">
          {days.map((d, i) => {
            const last = i === days.length - 1;
            return (
              <div key={d.label} className="group flex h-full flex-1 flex-col items-center">
                <div className="relative flex w-full flex-1 items-end justify-center">
                  <div
                    className={`relative w-full max-w-10 rounded-t-md transition ${last ? 'bg-[#fa940c]' : 'bg-[#fdd08d] group-hover:bg-[#fbb960]'}`}
                    style={{ height: `${(d.amount / top) * 100}%` }}
                  >
                    <span
                      className={`absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-800 shadow ring-1 ring-black/5 ${
                        last ? '' : 'hidden group-hover:block'
                      }`}
                    >
                      {formatCurrency(d.amount)}
                    </span>
                  </div>
                </div>
                <span className="flex h-6 items-end text-xs text-slate-500">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { orders, customers, enquiries, deliveryStaff } = useData();
  const navigate = useNavigate();
  const [range, setRange] = useState(7);

  const count = (fn) => orders.filter(fn).length;
  const now = new Date();
  const todayStart = startOfDay(now);

  // Orders in the last 7 days vs the 7 days before (for the trend arrow).
  const inWindow = (o, fromDays, toDays) => {
    const t = new Date(o.createdAt).getTime();
    return t >= todayStart - (fromDays - 1) * DAY && t < todayStart + DAY - toDays * DAY;
  };
  const last7 = count((o) => inWindow(o, 7, 0));
  const prev7 = count((o) => inWindow(o, 14, 7));

  const stats = [
    { label: 'Total Orders', value: orders.length, icon: Package, tone: 'bg-[#fbe3d3] text-[#d9662a]', trend: pct(last7, prev7), highlight: true, to: '/admin/orders' },
    { label: "Today's Orders", value: count((o) => isToday(o.createdAt)), icon: ShoppingCart, tone: 'bg-green-50 text-green-600', to: '/admin/orders' },
    { label: 'Pending', value: count((o) => o.status === 'Placed'), icon: Clock, tone: 'bg-amber-50 text-amber-500', to: '/admin/orders?status=Placed' },
    { label: 'Accepted', value: count((o) => o.status === 'Accepted'), icon: BadgeCheck, tone: 'bg-blue-50 text-blue-600', to: '/admin/orders?status=Accepted' },
    { label: 'Preparing', value: count((o) => o.status === 'Preparing'), icon: ChefHat, tone: 'bg-violet-50 text-violet-600', to: '/admin/orders?status=Preparing' },
    {
      label: 'Out for Delivery',
      value: count((o) => o.status === 'Out for Delivery' || o.status === 'Picked Up'),
      icon: Truck,
      tone: 'bg-orange-50 text-orange-500',
      to: '/admin/orders?status=Out for Delivery',
    },
    { label: 'Delivered', value: count((o) => o.status === 'Delivered'), icon: CheckCircle2, tone: 'bg-green-50 text-green-600', to: '/admin/orders?status=Delivered' },
  ];

  const segments = [
    { label: 'Delivered', color: '#48b537', count: count((o) => o.status === 'Delivered') },
    { label: 'Accepted', color: '#377efe', count: count((o) => o.status === 'Accepted') },
    { label: 'Preparing', color: '#ffc017', count: count((o) => o.status === 'Preparing') },
    { label: 'Out for Delivery', color: '#fd860c', count: count((o) => o.status === 'Out for Delivery' || o.status === 'Picked Up') },
    { label: 'Pending', color: '#fe4638', count: count((o) => o.status === 'Placed') },
  ];

  // Delivered sales per day.
  const sales = useMemo(() => {
    const perDay = (n, offset) =>
      Array.from({ length: n }, (_, i) => {
        const start = todayStart - (n - 1 - i + offset) * DAY;
        const amount = orders
          .filter((o) => o.status === 'Delivered')
          .filter((o) => {
            const t = new Date(o.createdAt).getTime();
            return t >= start && t < start + DAY;
          })
          .reduce((s, o) => s + o.total, 0);
        return { label: new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), amount };
      });
    const days = perDay(range, 0);
    const prev = perDay(range, range);
    const total = days.reduce((s, d) => s + d.amount, 0);
    const prevTotal = prev.reduce((s, d) => s + d.amount, 0);
    return { days, total, change: pct(total, prevTotal) };
  }, [orders, range, todayStart]);

  const recent = orders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  const staffFirstName = (id) => deliveryStaff.find((d) => d.id === id)?.name.split(' ')[0];

  const newCustomers7 = customers.filter((c) => new Date(c.joinedAt).getTime() >= todayStart - 6 * DAY).length;
  const newEnquiries = enquiries.filter((e) => e.status === 'New').length;

  const quickActions = [
    { label: 'Add Product', icon: Package, onClick: () => navigate('/admin/products/new') },
    { label: 'Add Category', icon: Layers, onClick: () => navigate('/admin/categories?new=1') },
    { label: 'Assign Delivery', icon: Bike, onClick: () => navigate('/admin/orders?status=Accepted') },
    { label: 'View Enquiries', icon: Handshake, onClick: () => navigate('/admin/enquiries') },
  ];

  return (
    <div className="space-y-5">
      <TodayPanel />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Orders by status */}
        <section className={`${panel} p-5 xl:col-span-5`}>
          <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
            <Package className="h-6 w-6" strokeWidth={1.8} /> Orders by Status
          </h2>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative">
              <Donut segments={segments} total={orders.length} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-4xl font-bold text-slate-900">{orders.length}</p>
                <p className="text-slate-600">Total Orders</p>
              </div>
            </div>
            <ul className="w-full flex-1 space-y-3.5">
              {segments.map((s) => (
                <li key={s.label} className="flex items-center gap-3 text-[16px]">
                  <span className="h-3.5 w-3.5 rounded" style={{ background: s.color }} />
                  <span className="flex-1 text-slate-800">{s.label}</span>
                  <span className="font-bold text-slate-900">{s.count}</span>
                  <span className="w-16 text-right text-slate-600">({orders.length ? ((s.count / orders.length) * 100).toFixed(1) : 0}%)</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Sales overview */}
        <section className={`${panel} p-5 xl:col-span-4`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
              <BarChart3 className="h-6 w-6" strokeWidth={1.8} /> Sales Overview
            </h2>
            <select
              value={range}
              onChange={(e) => setRange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-accent-500"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
            </select>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <p className="text-3xl font-bold text-slate-900">{formatCurrency(sales.total)}</p>
            <Trend value={sales.change} />
          </div>
          <p className="text-slate-600">Delivered orders</p>
          <SalesChart days={range === 7 ? sales.days : sales.days.filter((_, i) => i % 2 === 1)} />
        </section>

        {/* Quick actions */}
        <section className={`${panel} p-5 xl:col-span-3`}>
          <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
            <Zap className="h-6 w-6 text-accent-500" strokeWidth={1.8} /> Quick Actions
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {quickActions.map(({ label, icon: Icon, onClick }) => (
              <button
                key={label}
                onClick={onClick}
                className="flex flex-col items-center gap-2 rounded-xl bg-white px-2 py-5 text-[15px] font-semibold text-slate-800 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <Icon className="h-8 w-8 text-[#d9662a]" strokeWidth={1.6} />
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>

      <TrendsPanel />
      <EarningsPanel />

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Recent orders */}
        <section className={`${panel} p-5 xl:col-span-7`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
              <Package className="h-6 w-6 text-[#d9662a]" strokeWidth={1.8} /> Recent Orders
            </h2>
            <Link to="/admin/orders" className="flex items-center gap-1 font-medium text-[#7e1c65] hover:underline">
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <ResponsiveTable className="min-w-full text-[15px]" wrapClassName="mt-4">
              <thead>
                <tr className="bg-slate-100 text-left text-slate-800">
                  <th className="rounded-l-lg px-2.5 py-2.5 font-semibold">Order ID</th>
                  <th className="px-2.5 py-2.5 font-semibold">Customer</th>
                  <th className="px-2.5 py-2.5 font-semibold">Amount</th>
                  <th className="px-2.5 py-2.5 font-semibold">Status</th>
                  <th className="px-2.5 py-2.5 font-semibold">Assigned To</th>
                  <th className="rounded-r-lg px-2.5 py-2.5 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((o) => (
                  <tr key={o.id} onClick={() => navigate(`/admin/orders/${o.id}`)} className="cursor-pointer hover:bg-brand-50/60">
                    <td className="px-2.5 py-2.5">
                      <span className="rounded-md bg-[#f9ebe5] px-2 py-1 font-semibold text-[#261718]">#{o.id}</span>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-slate-800">{o.customerName}</td>
                    <td className="px-2.5 py-2.5 font-bold text-slate-900">{formatCurrency(o.total)}</td>
                    <td className="px-2.5 py-2.5">
                      <Badge status={o.status} />
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-800">{staffFirstName(o.deliveryPersonId) || '—'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-slate-700">{timeAgo(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
        </section>

        <div className="min-w-0 space-y-4 xl:col-span-5">
          <Link to="/admin/customers" className={`${panel} flex items-center gap-4 p-4 transition hover:shadow-md`}>
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#fdf0e6] text-[#d9662a]">
              <Users className="h-8 w-8" strokeWidth={1.6} />
            </span>
            <div className="flex-1">
              <p className="text-slate-700">Total Customers</p>
              <p className="text-3xl font-bold text-slate-900">{customers.length.toLocaleString('en-IN')}</p>
            </div>
            {newCustomers7 > 0 && <span className="self-end rounded-md bg-green-50 px-2 py-0.5 text-sm font-semibold text-green-600">+{newCustomers7} this week</span>}
          </Link>

          <Link to="/admin/enquiries" className={`${panel} flex items-center gap-4 p-4 transition hover:shadow-md`}>
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#fdf0e6] text-[#d9662a]">
              <Store className="h-8 w-8" strokeWidth={1.6} />
            </span>
            <div className="flex-1">
              <p className="text-slate-700">Franchise Enquiries</p>
              <p className="text-3xl font-bold text-slate-900">{enquiries.length}</p>
            </div>
            {newEnquiries > 0 && <span className="self-end rounded-md bg-green-50 px-2 py-0.5 text-sm font-semibold text-green-600">{newEnquiries} new</span>}
          </Link>

          <div className="relative overflow-hidden rounded-2xl p-6 text-white shadow-sm" style={{ background: 'linear-gradient(110deg,#99411c 0%,#b8622f 55%,#f0a868 100%)' }}>
            <img src="/admin-franchise-shop.jpg" alt="" className="absolute bottom-0 right-0 h-full max-w-[45%] object-cover object-left" style={{ maskImage: 'linear-gradient(90deg, transparent, black 30%)' }} />
            <div className="relative max-w-[60%]">
              <h3 className="text-2xl font-bold leading-tight">Become a Franchise Partner</h3>
              <p className="mt-1 text-white/90">Expand Click Mart 24 in your city!</p>
              <Link to="/admin/enquiries" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-semibold text-slate-900 shadow hover:bg-slate-50">
                View Enquiries <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
