import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, CalendarDays, CircleCheck, Eye, IndianRupee, Package, Phone, Search, UserRound, WalletMinimal, X } from 'lucide-react';
import { BackButton, BellButton, LoadError, Loading, Sheet, TopBar, formatStamp, localYmd } from '../../components/delivery/kit';
import { useApiData, useDebounced } from '../../components/delivery/useDeliveryApi';
import { formatCurrency, formatDate, phoneFmt } from '../../lib/format';

export default function DeliveryHistory() {
  const [query, setQuery] = useState('');
  const [date, setDate] = useState('');
  const q = useDebounced(query.trim());

  const summary = useApiData('/api/delivery/summary');
  const params = new URLSearchParams({ scope: 'history', ...(date ? { date } : { days: '365' }), ...(q ? { q } : {}) });
  const list = useApiData(`/api/delivery/orders?${params}`);

  const s = summary.data;
  const shown = list.data || [];
  const filtered = Boolean(q || date);
  const pending = s?.active.total || 0;

  return (
    <>
      <TopBar left={<BackButton />} right={<BellButton count={s?.active.assigned || 0} />}>
        <div className="relative z-10 mt-4 pr-24 sm:pr-32">
          <h1 className="text-2xl font-bold">Delivered History</h1>
          <p className="mt-1 text-sm text-brand-100">View your completed delivery orders and collections.</p>
        </div>
        <Bike className="pointer-events-none absolute -right-2 top-16 h-28 w-28 text-accent-500/80" strokeWidth={1.5} />
      </TopBar>

      <Sheet>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat icon={CircleCheck} tone="bg-green-50 text-green-600" value={s ? s.today.delivered : '–'} label="Delivered Today" />
          <Stat
            icon={WalletMinimal}
            tone="bg-blue-50 text-blue-600"
            value={s ? formatCurrency(s.today.codCollected) : '–'}
            label="COD Collected Today"
          />
          <Stat icon={CalendarDays} tone="bg-violet-50 text-violet-600" value={s ? s.totalDelivered : '–'} label="Total Delivered" />
          <Stat icon={IndianRupee} tone="bg-amber-50 text-amber-600" value={s ? formatCurrency(s.today.earnings) : '–'} label={`Earned Today${s ? ` · ${formatCurrency(s.totalEarnings)} total` : ''}`} />
        </div>

        <div className="mt-3 flex gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus-within:border-accent-500">
            <Search className="h-5 w-5 shrink-0 text-slate-600" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order ID, name"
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
              max={s?.date || localYmd(new Date().toISOString())}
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

        {list.error && !list.data ? (
          <div className="mt-4">
            <LoadError error={list.error} onRetry={list.reload} />
          </div>
        ) : list.loading && !list.data ? (
          <div className="mt-4">
            <Loading text="Loading deliveries…" />
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
            <Package className="h-10 w-10 text-slate-300" />
            <p className="mt-2 font-semibold text-slate-800">{filtered ? 'No matching deliveries' : 'No deliveries yet'}</p>
            {!filtered && pending > 0 && (
              <Link to="/delivery" className="mt-2 text-sm font-semibold text-accent-600">
                You have {pending} order{pending > 1 ? 's' : ''} to deliver →
              </Link>
            )}
          </div>
        ) : (
          <ul className={`mt-4 grid gap-3 transition-opacity md:grid-cols-2 ${list.loading ? 'opacity-60' : ''}`}>
            {shown.map((o) => (
              <li key={o.id} className="rounded-2xl border-l-4 border-l-green-600 bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-2 text-[15px] font-bold text-brand-900">
                    <span className="shrink-0 rounded-lg bg-green-50 p-1">
                      <Package className="h-4 w-4 text-green-700" />
                    </span>
                    <span className="truncate">Order ID: {o.id}</span>
                  </p>
                  <p className="shrink-0 text-lg font-extrabold leading-tight text-brand-900">{formatCurrency(o.total)}</p>
                </div>
                <div className="mt-2 space-y-1 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-slate-900">
                    <UserRound className="h-4 w-4 shrink-0 text-slate-600" /> <span className="truncate">{o.customerName}</span>
                  </p>
                  <a href={`tel:${o.phone}`} className="flex w-fit items-center gap-2 text-slate-700">
                    <Phone className="h-4 w-4 shrink-0 text-slate-600" /> {phoneFmt(o.phone)}
                  </a>
                  <p className="flex items-center gap-2 text-xs text-slate-700">
                    <CalendarDays className="h-4 w-4 shrink-0 text-slate-600" /> {formatStamp(o.deliveredAt)}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                    <CircleCheck className="h-4 w-4 fill-green-600 text-white" /> {o.paymentMethod === 'Online' ? 'Paid Online' : 'COD Collected'}
                  </span>
                  <Link
                    to={`/delivery/orders/${o.id}`}
                    className="flex items-center gap-1 whitespace-nowrap rounded-xl border border-accent-500 px-3 py-1.5 text-sm font-semibold text-accent-600 hover:bg-accent-400/10"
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
