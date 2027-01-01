/* eslint-disable react-refresh/only-export-components */
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell } from 'lucide-react';
import { useInbox } from './inbox';

// Shared pieces for the delivery partner screens (DeliveryBoy_Ui mockups).

const cx = (...c) => c.filter(Boolean).join(' ');

export const HEADER_BG = 'bg-linear-to-br from-brand-900 via-brand-600 to-brand-500';

export function BrandMark({ className }) {
  return (
    <div className={cx('flex items-center gap-2', className)}>
      <img src="/logo-mark.png" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="leading-tight">
        <p className="text-xl font-extrabold tracking-tight text-white">
          Click Mart <span className="text-accent-400">24</span>
        </p>
        <p className="text-[11px] font-medium text-brand-100">Daily Needs, Delivered</p>
      </div>
    </div>
  );
}

// Brown header with left / centre logo / right slots. Children render under the logo row.
export function TopBar({ left, right, children }) {
  return (
    <header className={cx('relative overflow-hidden px-4 pb-9 pt-4 text-white sm:px-6 lg:px-8', HEADER_BG)}>
      <div className="relative z-10 grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
        <div>{left}</div>
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <div className="flex justify-end">{right}</div>
      </div>
      {children}
    </header>
  );
}

// Cream sheet that overlaps the header with rounded top corners.
export function Sheet({ className, children }) {
  return <div className={cx('relative z-10 -mt-6 rounded-t-3xl bg-cream px-3 pb-6 pt-4 sm:px-5 lg:px-8 lg:pt-6', className)}>{children}</div>;
}

export function BackButton({ fallback = '/delivery' }) {
  const navigate = useNavigate();
  return (
    <button
      aria-label="Back"
      onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback))}
      className="rounded-full p-2 hover:bg-white/10"
    >
      <ArrowLeft className="h-6 w-6" />
    </button>
  );
}

// Unread notifications; opens the list.
export function BellButton() {
  const { notices: count } = useInbox();
  return (
    <Link to="/delivery/notifications" aria-label={count ? `Notifications, ${count} new` : 'Notifications'} className="relative block rounded-full p-2 hover:bg-white/10">
      <Bell className="h-6 w-6" />
      {count > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold">
          {count}
        </span>
      )}
    </Link>
  );
}

// What the rider sees for each order status. Accepted / Preparing = assigned, not picked up yet.
const RIDER_LABEL = { Accepted: 'Assigned', Preparing: 'Assigned' };
export const riderStatus = (s) => RIDER_LABEL[s] || s;

const CHIP_STYLES = {
  Assigned: 'bg-blue-100 text-blue-700',
  'Picked Up': 'bg-amber-100 text-amber-800',
  'Out for Delivery': 'bg-violet-100 text-violet-700',
  Delivered: 'bg-green-100 text-green-700',
  New: 'bg-blue-100 text-blue-700',
};

export function StatusChip({ status, label, icon: Icon, className }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold',
        CHIP_STYLES[status] || 'bg-slate-200 text-slate-600',
        className,
      )}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {label || status}
    </span>
  );
}

export const historyAt = (order, status) => order.history.findLast((h) => h.status === status)?.at;
export const deliveredAt = (order) => historyAt(order, 'Delivered') || order.createdAt;

export const fullAddress = (a) => `${a.line}, ${a.city} - ${a.pincode}`;
export const mapsLink = (a) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(a))}`;

// "10 Dec 2026, 10:05 AM"
export const formatStamp = (iso) =>
  new Date(iso)
    .toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(/am|pm/, (m) => m.toUpperCase());

// Local "YYYY-MM-DD", to compare with <input type="date">.
export const localYmd = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Loading / error placeholders for API-backed sections.
export function Loading({ text = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-accent-400/30 border-t-accent-500" />
      <p className="mt-3 text-sm text-slate-500">{text}</p>
    </div>
  );
}

export function LoadError({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-rose-50 px-6 py-8 text-center ring-1 ring-rose-200">
      <p className="font-semibold text-rose-800">Couldn&apos;t load this</p>
      <p className="mt-1 text-sm text-rose-700">{error?.message || 'Something went wrong'}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200">
          Try again
        </button>
      )}
    </div>
  );
}
