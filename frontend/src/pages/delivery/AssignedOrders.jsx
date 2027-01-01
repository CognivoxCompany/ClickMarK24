import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bike,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Eye,
  LogOut,
  MapPin,
  Menu,
  Package,
  PackageCheck,
  ShoppingBag,
  UserRound,
  WalletMinimal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BellButton, LoadError, Loading, Sheet, StatusChip, TopBar, riderStatus } from '../../components/delivery/kit';
import { useApiData, useDeliveryRequest } from '../../components/delivery/useDeliveryApi';
import { formatCurrency, formatDate, initials, phoneFmt } from '../../lib/format';

const POLL_MS = 30000; // pick up newly assigned orders without a manual refresh

const TABS = [
  { key: 'assigned', label: 'Assigned Orders', tile: 'Assigned', icon: ClipboardList, tone: 'border-blue-200 bg-blue-50 text-blue-600' },
  { key: 'picked', label: 'Picked Up', tile: 'Picked Up', icon: Package, tone: 'border-accent-400/40 bg-accent-400/10 text-accent-600' },
  { key: 'out', label: 'Out for Delivery', tile: 'Out for Delivery', icon: Bike, tone: 'border-violet-200 bg-violet-50 text-violet-600' },
  { key: 'done', label: 'Completed', tile: 'Completed', icon: CircleCheck, tone: 'border-green-200 bg-green-50 text-green-600' },
];

export default function AssignedOrders() {
  const { delivery, logout } = useAuth();
  const request = useDeliveryRequest();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'assigned';
  const [menuOpen, setMenuOpen] = useState(false);
  const [onlineSaving, setOnlineSaving] = useState(null); // the value being saved, shown right away

  const summary = useApiData('/api/delivery/summary', { pollMs: POLL_MS });
  const activeReq = useApiData('/api/delivery/orders?scope=active', { pollMs: POLL_MS });
  const day = summary.data?.date;
  const todayReq = useApiData(day ? `/api/delivery/orders?scope=history&date=${day}` : null, { pollMs: POLL_MS });

  const me = delivery;
  const active = activeReq.data || [];
  const lists = {
    assigned: active,
    picked: active.filter((o) => o.status === 'Picked Up'),
    out: active.filter((o) => o.status === 'Out for Delivery'),
    done: todayReq.data || [],
  };
  const shown = lists[tab];
  const listReq = tab === 'done' ? todayReq : activeReq;
  const online = onlineSaving ?? Boolean(summary.data?.online);

  const toggleOnline = async () => {
    const next = !online;
    setOnlineSaving(next);
    try {
      await request('/api/delivery/me/online', { method: 'PATCH', body: { online: next } });
      await summary.reload();
    } catch {
      /* keep the old value; the switch flips back below */
    } finally {
      setOnlineSaving(null);
    }
  };

  const selectTab = (key) => setParams(key === 'assigned' ? {} : { tab: key }, { replace: true });

  return (
    <>
      <TopBar
        left={
          <HeaderMenu
            open={menuOpen}
            setOpen={setMenuOpen}
            onLogout={() => {
              logout('delivery');
              navigate('/delivery/login');
            }}
          />
        }
        right={<BellButton />}
      >
        <div className="relative z-10 mt-4 flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-accent-400 to-accent-600 text-xl font-extrabold text-white ring-4 ring-accent-400/60">
            {initials(me.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-lg font-bold leading-tight">{me.name}</p>
            <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
              <Bike className="h-3.5 w-3.5 text-accent-600" /> Delivery Partner
            </span>
            <p className="mt-1 text-xs text-brand-100">{summary.data ? `${summary.data.totalDelivered} deliveries completed` : '\u00a0'}</p>
          </div>
          <button
            role="switch"
            aria-checked={online}
            onClick={toggleOnline}
            disabled={!summary.data || onlineSaving !== null}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white py-1 pl-2.5 pr-1 text-xs font-bold"
          >
            <span className={online ? 'text-green-700' : 'text-slate-500'}>{online ? 'Online' : 'Offline'}</span>
            <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${online ? 'bg-green-500' : 'bg-slate-300'}`}>
              <span className={`h-4 w-4 rounded-full bg-white shadow transition ${online ? 'translate-x-4' : ''}`} />
            </span>
          </button>
        </div>
        <Bike className="pointer-events-none absolute -right-4 top-14 h-36 w-36 text-white/5" />
      </TopBar>

      <Sheet>
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-brand-900">
            <CalendarDays className="h-6 w-6" /> Today&apos;s Overview
          </h2>
          <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
            <CalendarDays className="h-4 w-4" /> {formatDate(new Date().toISOString())}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          {TABS.map(({ key, tile, icon: Icon, tone }) => (
            <button
              key={key}
              onClick={() => selectTab(key)}
              className={`flex flex-col items-center rounded-2xl border px-1 py-2.5 text-center ${tone} ${tab === key ? 'ring-2 ring-accent-500/50' : ''}`}
            >
              <Icon className="h-6 w-6" />
              <span className="mt-1 text-xl font-bold text-slate-900">{lists[key].length}</span>
              <span className="text-[11px] leading-tight text-slate-700">{tile}</span>
            </button>
          ))}
        </div>

        <div className="-mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => selectTab(key)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === key ? 'bg-accent-500 text-white shadow-md shadow-accent-600/30' : 'border border-slate-200 bg-white text-brand-900'
              }`}
            >
              {label} ({lists[key].length})
            </button>
          ))}
        </div>

        {summary.data && !online && tab !== 'done' && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">You are offline. Go online to get new orders.</p>
        )}

        {listReq.error && !listReq.data ? (
          <div className="mt-4">
            <LoadError error={listReq.error} onRetry={listReq.reload} />
          </div>
        ) : listReq.loading && !listReq.data ? (
          <div className="mt-4">
            <Loading text="Loading your orders…" />
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
            <PackageCheck className="h-10 w-10 text-slate-300" />
            <p className="mt-2 font-semibold text-slate-800">No orders here</p>
            <p className="mt-1 text-sm text-slate-500">
              {tab === 'done' ? 'Orders you deliver today will show here.' : 'New orders assigned by the admin will show here.'}
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {shown.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

function OrderCard({ order: o }) {
  const status = riderStatus(o.status);
  const done = o.status === 'Delivered';
  return (
    <li className={`flex flex-col rounded-2xl border-l-4 bg-white p-3 shadow-sm ring-1 ring-slate-200 ${done ? 'border-l-green-600' : 'border-l-accent-500'}`}>
      <div className="flex gap-3">
        <span className="h-fit rounded-xl bg-accent-400/15 p-2.5">
          <ShoppingBag className="h-6 w-6 text-accent-600" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold text-brand-900">Order ID: {o.id}</p>
            <StatusChip status={status === 'Assigned' ? 'New' : status} label={status === 'Assigned' ? 'New' : status} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <UserRound className="h-4 w-4 shrink-0 text-slate-600" />
            <span className="font-semibold text-slate-900">{o.customerName}</span>
            <span className="text-slate-300">|</span>
            <a href={`tel:${o.phone}`} className="whitespace-nowrap text-slate-700">
              {phoneFmt(o.phone)}
            </a>
          </p>
          <p className="mt-1 flex items-start gap-2 text-sm text-slate-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <span className="line-clamp-2">
              {o.address.line}, {o.address.city} – {o.address.pincode}
            </span>
          </p>
        </div>
      </div>
      {o.cancelRequest?.status === 'pending' && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">Customer asked to cancel. Wait for the store.</p>}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <span className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-accent-400/15 px-3 py-2 text-sm font-semibold text-brand-900">
          <WalletMinimal className="h-5 w-5 shrink-0 text-brand-600" />
          <span className="whitespace-nowrap">
            {o.paymentMethod === 'Online' ? (
              <>Prepaid online · <span className="font-extrabold">collect nothing</span></>
            ) : (
              <>
                {done ? 'COD Collected' : 'COD Collection'}: <span className="text-base font-extrabold">{formatCurrency(o.total)}</span>
              </>
            )}
          </span>
        </span>
        <Link
          to={`/delivery/orders/${o.id}`}
          className="flex items-center gap-1.5 rounded-xl border border-accent-500 px-3 py-2 text-sm font-semibold text-accent-600 hover:bg-accent-400/10"
        >
          <Eye className="h-5 w-5" /> View Details
        </Link>
      </div>
    </li>
  );
}

function HeaderMenu({ open, setOpen, onLogout }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open, setOpen]);

  const item = 'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-brand-50';
  return (
    <div ref={ref} className="relative">
      <button aria-label="Menu" onClick={() => setOpen(!open)} className="rounded-full p-2 hover:bg-white/10">
        <Menu className="h-6 w-6" />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-40 w-48 overflow-hidden rounded-xl bg-white py-1 shadow-xl ring-1 ring-slate-200">
          <Link to="/delivery/history" className={item}>
            <CircleCheck className="h-4 w-4" /> Delivered history
          </Link>
          <Link to="/delivery/profile" className={item}>
            <UserRound className="h-4 w-4" /> Profile
          </Link>
          <button onClick={onLogout} className={`${item} text-rose-600`}>
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
