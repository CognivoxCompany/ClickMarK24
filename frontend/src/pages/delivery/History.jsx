import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, CalendarDays, CircleCheck, Eye, Package, Phone, Search, UserRound, WalletMinimal, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { BackButton, BellButton, Sheet, TopBar, deliveredAt, formatStamp, localYmd } from '../../components/delivery/kit';
import { ACTIVE_STATUSES } from '../../lib/constants';
import { formatCurrency, formatDate, isToday, phoneFmt } from '../../lib/format';

export default function DeliveryHistory() {
  const { delivery } = useAuth();
  const { orders } = useData();
  const [query, setQuery] = useState('');
  const [date, setDate] = useState('');

  const mine = orders.filter((o) => o.deliveryPersonId === delivery.id);
  const done = mine
    .filter((o) => o.status === 'Delivered')
    .map((o) => ({ ...o, deliveredAt: deliveredAt(o) }))
    .sort((a, b) => new Date(b.deliveredAt) - new Date(a.deliveredAt));
  const today = done.filter((o) => isToday(o.deliveredAt));
  const newCount = mine.filter((o) => o.status === 'Accepted' || o.status === 'Preparing').length;

  const q = query.trim().toLowerCase();
  const shown = done.filter(
    (o) =>
      (!date || localYmd(o.deliveredAt) === date) &&
      (!q || o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.phone.includes(q)),
  );
  const pending = mine.filter((o) => ACTIVE_STATUSES.includes(o.status)).length;

  return (
    <>
      <TopBar left={<BackButton />} right={<BellButton count={newCount} />}>
        <div className="relative z-10 mt-4 pr-24">
          <h1 className="text-2xl font-bold">Delivered History</h1>
          <p className="mt-1 text-sm text-brand-100">View your completed delivery orders and collections.</p>
        </div>
        <Bike className="pointer-events-none absolute -right-2 top-16 h-28 w-28 text-accent-500/80" strokeWidth={1.5} />
      </TopBar>

      <Sheet>
        <div className="grid grid-cols-3 gap-2">
          <Stat icon={CircleCheck} tone="bg-green-50 text-green-600" value={today.length} label="Delivered Today" />
          <Stat
            icon={WalletMinimal}
            tone="bg-blue-50 text-blue-600"
            value={formatCurrency(today.reduce((s, o) => s + o.total, 0))}
            label="COD Collected Today"
          />
          <Stat icon={CalendarDays} tone="bg-violet-50 text-violet-600" value={done.length} label="Total Delivered" />
        </div>

        <div className="mt-3 flex gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus-within:border-accent-500">
            <Search className="h-5 w-5 shrink-0 text-slate-600" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by Order ID, Customer…"
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-500"
            />
          </label>
          <label className="relative flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800">
            <CalendarDays className="h-5 w-5 shrink-0 text-brand-900" />
            <span className="whitespace-nowrap">{date ? formatDate(`${date}T12:00:00`) : 'All dates'}</span>
            {/* Native picker sits invisibly over the label so the whole chip opens it. */}
            <input
              type="date"
              aria-label="Filter by date"
              value={date}
              max={localYmd(new Date().toISOString())}
              onChange={(e) => setDate(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          {date && (
            <button aria-label="Clear date" onClick={() => setDate('')} className="rounded-xl border border-slate-300 bg-white px-2 text-slate-600">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {shown.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
            <Package className="h-10 w-10 text-slate-300" />
            <p className="mt-2 font-semibold text-slate-800">{done.length ? 'No matching deliveries' : 'No deliveries yet'}</p>
            {!done.length && pending > 0 && (
              <Link to="/delivery" className="mt-2 text-sm font-semibold text-accent-600">
                You have {pending} order{pending > 1 ? 's' : ''} to deliver →
              </Link>
            )}
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {shown.map((o) => (
              <li key={o.id} className="flex gap-2 rounded-2xl border-l-4 border-l-green-600 bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <span className="h-fit rounded-xl bg-green-50 p-1.5">
                  <Package className="h-5 w-5 text-green-700" />
                </span>
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="whitespace-nowrap text-[15px] font-bold text-brand-900">Order ID: {o.id}</p>
                  <p className="flex items-center gap-2 font-semibold text-slate-900">
                    <UserRound className="h-4 w-4 shrink-0 text-slate-600" /> <span className="truncate">{o.customerName}</span>
                  </p>
                  <a href={`tel:${o.phone}`} className="flex items-center gap-2 text-slate-700">
                    <Phone className="h-4 w-4 shrink-0 text-slate-600" /> {phoneFmt(o.phone)}
                  </a>
                  <p className="flex items-center gap-2 whitespace-nowrap text-xs text-slate-700">
                    <CalendarDays className="h-4 w-4 shrink-0 text-slate-600" /> {formatStamp(o.deliveredAt)}
                  </p>
                </div>
                <div className="flex flex-col items-center justify-center gap-1.5 border-l border-slate-200 pl-2">
                  <p className="text-lg font-extrabold text-brand-900">{formatCurrency(o.total)}</p>
                  <span className="flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
                    <CircleCheck className="h-4 w-4 fill-green-600 text-white" /> Collected
                  </span>
                  <Link
                    to={`/delivery/orders/${o.id}`}
                    className="flex items-center gap-1 whitespace-nowrap rounded-xl border border-accent-500 px-2.5 py-1.5 text-xs font-semibold text-accent-600"
                  >
                    <Eye className="h-4 w-4" /> View Details
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

function Stat({ icon: Icon, tone, value, label }) {
  return (
    <div className={`flex flex-col items-start gap-1 rounded-2xl p-2.5 ${tone}`}>
      <Icon className="h-6 w-6" />
      <p className="text-lg font-extrabold leading-tight text-slate-900">{value}</p>
      <p className="text-[11px] font-medium leading-tight text-slate-700">{label}</p>
    </div>
  );
}
