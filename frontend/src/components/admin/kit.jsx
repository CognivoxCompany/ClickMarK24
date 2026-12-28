import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Ban, CheckCircle2, ChefHat, ChevronDown, ChevronLeft, ChevronRight, Clock, MoreVertical, PackageCheck, Search, Truck, XCircle } from 'lucide-react';
import { STATUS_STYLES, statusLabel } from '../../lib/constants';
import { initials } from '../../lib/format';
import { Button, Modal } from '../ui';

// Shared pieces for the chai-themed admin list pages (categories, products, customers).

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative block">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl bg-white py-3 pl-12 pr-4 text-[16px] shadow-sm ring-1 ring-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-500"
      />
    </label>
  );
}

export function SelectBox({ icon: Icon, value, onChange, children, label }) {
  return (
    <label className="relative block">
      <Icon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full appearance-none rounded-xl bg-white py-3 pl-12 pr-11 text-[16px] text-slate-800 shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
    </label>
  );
}

// Big stat card with a tinted gradient. `trend` shows a small green "↑ +n".
export function BigStat({ label, value, icon: Icon, tone, bg, trend, badge }) {
  return (
    <div className={`flex items-center gap-4 rounded-2xl bg-gradient-to-r ${bg} p-4 shadow-sm ring-1 ring-black/5 sm:gap-5 sm:p-5`}>
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:h-16 sm:w-16 ${tone}`}>
        <Icon className="h-8 w-8 sm:h-9 sm:w-9" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="text-base text-slate-800 sm:text-[17px]">{label}</p>
        <p className="flex flex-wrap items-baseline gap-x-3 text-3xl font-bold text-slate-900 sm:text-4xl">
          {value}
          {trend > 0 && (
            <span className="inline-flex items-center gap-0.5 text-base font-semibold text-green-600">
              <ArrowUp className="h-4 w-4" /> +{trend}
            </span>
          )}
          {badge && <span className="rounded-lg bg-green-100 px-2 py-0.5 text-base font-semibold text-green-700">{badge}</span>}
        </p>
      </div>
    </div>
  );
}

function pageList(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const keep = new Set([1, total, current - 1, current, current + 1, ...(current <= 4 ? [2, 3, 4, 5] : []), ...(current >= total - 3 ? [total - 4, total - 3, total - 2, total - 1] : [])]);
  const sorted = [...keep].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export function Pagination({ page, pages, total, pageSize, noun, onPage, note }) {
  const from = total ? (page - 1) * pageSize + 1 : 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-slate-700">
        {total ? `Showing ${from}–${Math.min(page * pageSize, total)} of ${total.toLocaleString('en-IN')} ${noun}` : `No ${noun}`}
        {note && <span className="ml-2 text-sm text-slate-500">· {note}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <button onClick={() => onPage(page - 1)} disabled={page <= 1} className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200 disabled:opacity-40 sm:p-3" aria-label="Previous page">
          <ChevronLeft className="h-5 w-5" />
        </button>
        {pageList(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="px-1 text-slate-500">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              className={`h-10 min-w-10 rounded-xl px-2.5 font-semibold sm:h-11 sm:min-w-11 sm:px-3 shadow-sm ring-1 ${p === page ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-800 ring-slate-200 hover:bg-slate-50'}`}
            >
              {p}
            </button>
          ),
        )}
        <button onClick={() => onPage(page + 1)} disabled={page >= pages} className="rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200 disabled:opacity-40 sm:p-3" aria-label="Next page">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

// Category chip with the category emoji, e.g. "🍵 Chai".
export function CategoryChip({ category }) {
  if (!category) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#fbe9dc] px-3 py-1 font-semibold text-[#7a2e14]">
      <span>{category.emoji}</span> {category.name}
    </span>
  );
}

// Table that scrolls sideways from 1024px up (if it must) and turns each row into a labelled card below 1024px
// (see .stack-table in index.css). Labels come from the header cells; a <th data-label="…"> overrides the text.
export function ResponsiveTable({ className = '', wrapClassName = '', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const table = ref.current;
    if (!table) return;
    const heads = [...table.querySelectorAll('thead th')].map((th) => th.dataset.label ?? th.textContent.trim());
    table.querySelectorAll('tbody tr').forEach((tr) => {
      [...tr.children].forEach((td, i) => td.setAttribute('data-label', td.colSpan > 1 ? '' : heads[i] || ''));
    });
  });
  return (
    <div className={`overflow-x-auto ${wrapClassName}`}>
      <table ref={ref} className={`stack-table ${className}`}>
        {children}
      </table>
    </div>
  );
}

export const tableCard = 'overflow-hidden rounded-2xl bg-white/90 p-2 shadow-sm ring-1 ring-black/5';
export const theadRow = 'bg-slate-100 text-left text-slate-900';

// ---- Order status pill with icon (same look as the Orders page) ----
const STATUS_ICON = {
  Placed: Clock,
  Accepted: CheckCircle2,
  Preparing: ChefHat,
  'Picked Up': PackageCheck,
  'Out for Delivery': Truck,
  Delivered: CheckCircle2,
  Rejected: XCircle,
  Cancelled: Ban,
};

export function OrderStatusPill({ status }) {
  const Icon = STATUS_ICON[status] || Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 font-semibold ${STATUS_STYLES[status]}`}>
      <Icon className="h-4 w-4 shrink-0" /> {statusLabel(status)}
    </span>
  );
}

// ---- Initials avatar ----
const AVATAR_TONES = ['bg-[#fbe3d3] text-[#7a2e14]', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800'];

export function Avatar({ name, seed = name, className = 'h-11 w-11' }) {
  const n = [...String(seed)].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return <span className={`flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_TONES[n % AVATAR_TONES.length]} ${className}`}>{initials(name)}</span>;
}

// ---- Small "⋮" menu. items: [{ label, icon, onClick, href, danger }] ----
export function MoreMenu({ items, label = 'More actions' }) {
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
      <button type="button" onClick={() => setOpen(!open)} className="rounded-xl p-2.5 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50" aria-label={label} aria-expanded={open}>
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl bg-white py-1 text-left text-[15px] shadow-lg ring-1 ring-black/10">
          {items.filter(Boolean).map(({ label: text, icon: Icon, onClick, href, danger }) => {
            const cls = `flex w-full items-center gap-2 px-4 py-2 hover:bg-slate-50 ${danger ? 'text-rose-600' : 'text-slate-800'}`;
            return href ? (
              <a key={text} href={href} className={cls} onClick={() => setOpen(false)}>
                {Icon && <Icon className="h-4 w-4" />} {text}
              </a>
            ) : (
              <button
                key={text}
                type="button"
                className={cls}
                onClick={() => {
                  setOpen(false);
                  onClick();
                }}
              >
                {Icon && <Icon className="h-4 w-4" />} {text}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Shown after creating a login: the link the person opens to choose their password.
export function SetupLinkModal({ name, email, app, link, onClose }) {
  const [copied, setCopied] = useState(false);
  return (
    <Modal open onClose={onClose} title="Login link" footer={<Button onClick={onClose}>Done</Button>}>
      <p className="text-slate-700">
        Send this link to {name}. They open it to set their password, then sign in to the {app} with {email}.
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-100 p-2">
        <code className="min-w-0 flex-1 truncate text-xs">{link}</code>
        <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </Modal>
  );
}
