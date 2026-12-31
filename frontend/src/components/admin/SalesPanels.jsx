import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, CalendarRange, CheckCircle2, ChefHat, ChevronRight, Clock, Download, IndianRupee, Package, Phone, Truck, XCircle } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { ConfirmDialog, EmptyState, Modal, Toggle } from '../ui';
import { ACTIVE_STATUSES } from '../../lib/constants';
import { formatCurrency, formatDateTime, isToday } from '../../lib/format';
import { dayKey } from '../../lib/useAdminList';
import { daysAgo, downloadCsv, isStopped, ordersByWeekday, productSales, receivedBetween, revenueByMonth, startOfDay, stopStep, totalsOf } from '../../lib/sales';

// Dashboard and Analytics blocks about today, money and products.

const panel = 'min-w-0 rounded-2xl bg-white/90 p-5 shadow-sm ring-1 ring-black/5';

export function Kpi({ icon: Icon, tone, label, value, sub, to, onClick, small }) {
  const Tag = to ? Link : onClick ? 'button' : 'div';
  return (
    <Tag {...(to ? { to } : onClick ? { type: 'button', onClick } : {})} className={`${panel} block w-full text-left ${to || onClick ? 'transition hover:shadow-md' : ''}`}>
      <span className="flex items-center justify-between">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-6 w-6" strokeWidth={1.8} />
        </span>
        {(to || onClick) && <ChevronRight className="h-5 w-5 text-slate-400" />}
      </span>
      <span className={`mt-3 block font-bold text-slate-900 ${small ? 'line-clamp-2 text-xl' : 'text-3xl'}`}>{value}</span>
      <span className="block text-slate-700">{label}</span>
      {sub && <span className="block text-sm text-slate-500">{sub}</span>}
    </Tag>
  );
}

function ShopSwitch() {
  const { settings, setStoreOpen } = useData();
  const [asking, setAsking] = useState(false);
  const open = settings.isOpen !== false;
  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-black/5">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${open ? 'bg-emerald-500' : 'bg-rose-500'}`} />
        <span className="flex-1">
          <span className="block font-bold text-slate-900">{open ? 'Shop is open' : 'Shop is closed'}</span>
          <span className="block text-sm text-slate-600">{open ? 'Customers can place orders' : 'Customers cannot place orders'}</span>
        </span>
        <Toggle checked={open} onChange={() => setAsking(true)} label="Shop open" />
      </div>
      <ConfirmDialog
        open={asking}
        title={open ? 'Close the shop?' : 'Open the shop?'}
        message={open ? 'Customers can still look around in the app, but nobody can place an order until you open it again.' : 'Customers will be able to place orders right away.'}
        confirmLabel={open ? 'Close shop' : 'Open shop'}
        danger={open}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          setStoreOpen(!open);
        }}
      />
    </>
  );
}

export function TodayPanel() {
  const { orders, deliveryStaff } = useData();
  const [showRiders, setShowRiders] = useState(false);
  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const riders = deliveryStaff
    .map((d) => ({ ...d, open: active.filter((o) => o.deliveryPersonId === d.id) }))
    .filter((d) => d.active && (d.online || d.open.length));
  const money = totalsOf(receivedBetween(orders, startOfDay()));
  const count = (...s) => active.filter((o) => s.includes(o.status)).length;
  const deliveredToday = orders.filter((o) => o.status === 'Delivered' && isToday(o.history.findLast((h) => h.status === 'Delivered')?.at || o.createdAt)).length;
  const stoppedToday = orders.filter((o) => isStopped(o) && isToday(stopStep(o).at)).length;
  const steps = [
    { label: 'Pending', n: count('Placed'), icon: Clock, color: '#f59e0b' },
    { label: 'Preparing', n: count('Accepted', 'Preparing'), icon: ChefHat, color: '#8b5cf6' },
    { label: 'Out for delivery', n: count('Picked Up', 'Out for Delivery'), icon: Truck, color: '#0ea5e9' },
    { label: 'Delivered', n: deliveredToday, icon: CheckCircle2, color: '#22a447' },
    { label: 'Cancelled', n: stoppedToday, icon: XCircle, color: '#e11d48' },
  ];
  const all = steps.reduce((s, x) => s + x.n, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Today at a glance</h2>
          <p className="text-slate-600">
            {active.length} {active.length === 1 ? 'order' : 'orders'} in progress right now
          </p>
        </div>
        <ShopSwitch />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Package} tone="bg-[#fbe3d3] text-[#d9662a]" label="Orders today" value={orders.filter((o) => isToday(o.createdAt)).length} />
        <Kpi icon={IndianRupee} tone="bg-green-50 text-green-600" label="Received today" value={formatCurrency(money.total)} sub={`${formatCurrency(money.online)} online · ${formatCurrency(money.cash)} cash`} />
        <Kpi icon={Clock} tone="bg-amber-50 text-amber-600" label="In progress" value={active.length} to="/admin/orders" />
        <Kpi icon={Bike} tone="bg-sky-50 text-sky-600" label="Riders on duty" value={riders.length} onClick={() => setShowRiders(true)} />
      </div>
      <section className={panel}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900">Today's orders by status</h3>
          <Link to="/admin/orders" className="flex items-center gap-1 font-medium text-[#7e1c65] hover:underline">
            Manage orders <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-slate-100">{steps.map((s) => s.n > 0 && <span key={s.label} title={`${s.label}: ${s.n}`} style={{ width: `${(s.n / all) * 100}%`, background: s.color }} />)}</div>
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {steps.map(({ label, n, icon: Icon, color }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50" style={{ color }}>
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-xl font-bold leading-tight text-slate-900">{n}</span>
                <span className="block text-sm text-slate-600">{label}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-500">Pending, preparing and out for delivery include open orders from earlier days.</p>
      </section>
      <Modal open={showRiders} onClose={() => setShowRiders(false)} title="Riders on duty">
        {riders.length === 0 ? (
          <EmptyState icon={Bike} title="No rider is on duty" text="Riders show here when they switch to Online or have an open order." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {riders.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                <span>
                  <span className="block font-semibold text-slate-900">
                    {r.name} <span className={`text-sm font-medium ${r.online ? 'text-green-700' : 'text-slate-500'}`}>{r.online ? 'Online' : 'Offline'}</span>
                  </span>
                  <span className="block text-sm text-slate-600">
                    {r.open.length === 0
                      ? 'No open order'
                      : r.open.map((o, i) => (
                          <span key={o.id}>
                            {i > 0 && ', '}
                            <Link to={`/admin/orders/${o.id}`} className="text-[#7e1c65] hover:underline">
                              #{o.id}
                            </Link>{' '}
                            {o.status}
                          </span>
                        ))}
                  </span>
                </span>
                {r.phone && (
                  <a href={`tel:+91${r.phone}`} aria-label={`Call ${r.name}`} className="rounded-lg p-2 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                    <Phone className="h-5 w-5" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

function Bars({ data, valueOf, textOf, titleOf }) {
  const top = Math.max(...data.map(valueOf), 1);
  return (
    <div className="mt-5 flex h-48 items-end gap-1.5 sm:gap-2.5">
      {data.map((d) => (
        <div key={titleOf(d)} title={`${titleOf(d)}: ${textOf(d)}`} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
          <span className="mb-1 h-4 whitespace-nowrap text-[11px] font-semibold text-slate-700 opacity-0 group-hover:opacity-100">{textOf(d)}</span>
          <span className="w-full max-w-10 rounded-t-md bg-[#fa940c]" style={{ height: `${(valueOf(d) / top) * 75}%`, minHeight: valueOf(d) ? 3 : 0 }} />
          <span className="w-full border-t border-slate-200 pt-1.5 text-center text-xs text-slate-600">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function TrendsPanel() {
  const { orders, products } = useData();
  const months = useMemo(() => revenueByMonth(orders), [orders]);
  const week = useMemo(() => ordersByWeekday(orders), [orders]);
  const top = useMemo(() => productSales(receivedBetween(orders), products).filter((r) => r.qty > 0).sort((a, b) => b.qty - a.qty).slice(0, 5), [orders, products]);
  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <section className={`${panel} xl:col-span-5`}>
        <h3 className="text-lg font-bold text-slate-900">Revenue by month</h3>
        <p className="text-sm text-slate-600">Money received, last 12 months</p>
        <Bars data={months} valueOf={(m) => m.revenue} textOf={(m) => formatCurrency(m.revenue)} titleOf={(m) => m.title} />
      </section>
      <section className={`${panel} xl:col-span-3`}>
        <h3 className="text-lg font-bold text-slate-900">Orders by day of week</h3>
        <p className="text-sm text-slate-600">All time</p>
        <Bars data={week} valueOf={(d) => d.orders} textOf={(d) => d.orders} titleOf={(d) => d.label} />
      </section>
      <section className={`${panel} xl:col-span-4`}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Top products</h3>
          <Link to="/admin/analytics" className="font-medium text-[#7e1c65] hover:underline">
            Analytics
          </Link>
        </div>
        {top.length === 0 ? (
          <p className="py-12 text-center text-slate-500">No sales yet.</p>
        ) : (
          <ol className="mt-4 space-y-3.5">
            {top.map((r, i) => (
              <li key={r.id}>
                <span className="flex justify-between gap-3">
                  <span className="truncate font-medium text-slate-900">
                    {i + 1}. {r.name}
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-slate-600">{r.qty} sold</span>
                </span>
                <span className="mt-1.5 block h-2 rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-[#fa940c]" style={{ width: `${(r.qty / top[0].qty) * 100}%` }} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

const PRESETS = [
  { label: 'Today', from: () => startOfDay() },
  { label: '7 days', from: () => daysAgo(6) },
  { label: '30 days', from: () => daysAgo(29) },
  { label: 'This month', from: () => new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
  { label: 'All time', from: () => null },
];
const dateOf = (key) => (key ? new Date(`${key}T00:00:00`) : null);

// { from, to } as YYYY-MM-DD ('' = open), with presets.
export function DateRange({ value, onChange }) {
  const input = 'rounded-lg bg-white px-2.5 py-1.5 text-sm text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-500';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => {
        const from = p.from();
        const range = { from: from ? dayKey(from) : '', to: from ? dayKey() : '' };
        const on = range.from === value.from && range.to === value.to;
        return (
          <button key={p.label} type="button" aria-pressed={on} onClick={() => onChange(range)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${on ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}>
            {p.label}
          </button>
        );
      })}
      <CalendarRange className="ml-1 h-5 w-5 text-slate-500" />
      <input type="date" aria-label="From" className={input} value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
      <span className="text-slate-500">to</span>
      <input type="date" aria-label="To" className={input} value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
    </div>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export const useReceived = (range) => {
  const { orders } = useData();
  return useMemo(() => receivedBetween(orders, dateOf(range.from), dateOf(range.to)), [orders, range]);
};

const PAGE = 15;
export function EarningsPanel() {
  const [range, setRange] = useState({ from: dayKey(daysAgo(29)), to: dayKey() });
  const [shown, setShown] = useState(PAGE);
  const received = useReceived(range);
  const t = totalsOf(received);
  const tiles = [
    ['Total collected', t.total, `${t.count} ${t.count === 1 ? 'order' : 'orders'}`],
    ['Product sales', t.products, 'Without delivery and extra charges'],
    ['Cash (COD)', t.cash, `${t.cashCount} orders`],
    ['Online', t.online, `${t.onlineCount} orders`],
  ];
  const save = () =>
    downloadCsv(`earnings-${range.from || 'start'}-to-${range.to || dayKey()}.csv`, [
      ['Order', 'Received on', 'Customer', 'Phone', 'Payment', 'Items', 'Discount', 'Delivery', 'Extra charges', 'Total'],
      ...received.map(({ order: o, at }) => [o.id, at.toLocaleString('en-IN'), o.customerName, o.phone, o.paymentMethod, o.subtotal, o.discount || 0, o.deliveryCharge, (o.surcharges || []).reduce((s, x) => s + x.amount, 0), o.total]),
    ]);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Earnings & payments</h3>
          <p className="text-sm text-slate-600">Cash counts when the order is delivered, online payments when they are paid.</p>
        </div>
        <button type="button" onClick={save} disabled={!received.length} className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50">
          <Download className="h-4 w-4" /> Excel (CSV)
        </button>
      </div>
      <div className="mt-4">
        <DateRange
          value={range}
          onChange={(r) => {
            setRange(r);
            setShown(PAGE);
          }}
        />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl bg-[#fdf6ef] p-4">
            <p className="text-slate-700">{label}</p>
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(value)}</p>
            <p className="text-sm text-slate-600">{sub}</p>
          </div>
        ))}
      </div>
      {received.length === 0 ? (
        <p className="py-10 text-center text-slate-500">No money received in these days.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {received.slice(0, shown).map(({ order: o, at }) => (
            <li key={o.id}>
              <Link to={`/admin/orders/${o.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-brand-50/60">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-900">
                    #{o.id} · {o.customerName}
                  </span>
                  <span className="block text-sm text-slate-600">{formatDateTime(at)}</span>
                </span>
                <span className={`rounded-md px-2 py-0.5 text-sm font-semibold ${o.paymentMethod === 'Online' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>{o.paymentMethod === 'Online' ? 'Online' : 'Cash'}</span>
                <span className="w-20 text-right font-bold text-slate-900">{formatCurrency(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {shown < received.length && (
        <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className="mt-3 w-full rounded-xl py-2.5 font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
          Show more ({received.length - shown} left)
        </button>
      )}
    </section>
  );
}
