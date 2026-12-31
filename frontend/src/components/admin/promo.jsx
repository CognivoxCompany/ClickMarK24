import { useRef, useState } from 'react';
import { CloudUpload, RotateCcw, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { reasonOf } from '../../lib/useAdminList';

// Pieces shared by the Coupons, Offers and Banners pages.

export const panel = 'rounded-2xl bg-white/90 p-5 shadow-sm ring-1 ring-black/5';
export const inputCls = 'block w-full rounded-xl bg-white px-3.5 py-2.5 text-[15px] text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500';
export const primaryBtn = 'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60';

export function Labeled({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-semibold text-slate-900">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-slate-500">{hint}</span>}
    </label>
  );
}

export const FormError = ({ children }) =>
  children ? (
    <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
      {children}
    </p>
  ) : null;

export function FilterPills({ value, onChange, options }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(({ id, label, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${value === id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}
        >
          {label} <span className="opacity-70">{count}</span>
        </button>
      ))}
    </div>
  );
}

const TONES = { green: 'bg-green-100 text-green-700', amber: 'bg-amber-100 text-amber-800', sky: 'bg-sky-100 text-sky-800', slate: 'bg-slate-100 text-slate-600', rose: 'bg-rose-100 text-rose-700' };
export const Pill = ({ tone = 'slate', children }) => <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${TONES[tone]}`}>{children}</span>;

// Loading / failed states of a list; otherwise its children.
export function ListState({ items, error, onRetry, children }) {
  if (error && !items)
    return (
      <div className={`${panel} text-center`}>
        <p className="font-semibold text-slate-900">Could not load this list</p>
        <p className="mt-1 text-slate-600">{error}</p>
        <button onClick={onRetry} className={`${primaryBtn} mt-4`}>
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
      </div>
    );
  if (!items) return <p className={`${panel} text-center text-slate-600`}>Loading…</p>;
  return children;
}

// Picture field: uploads at once and gives back the address.
export function ImageField({ value, onChange, folder, label, optional }) {
  const { uploadImage } = useData();
  const file = useRef(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const choose = async (f) => {
    if (!f) return;
    setState({ busy: true, error: '' });
    try {
      onChange(await uploadImage(f, folder));
      setState({ busy: false, error: '' });
    } catch (e) {
      setState({ busy: false, error: reasonOf(e) });
    }
  };
  return (
    <div>
      <p className="mb-1.5 text-[15px] font-semibold text-slate-900">
        {label} {optional && <span className="font-normal text-slate-500">(optional)</span>}
      </p>
      <div className="relative">
        <button type="button" disabled={state.busy} onClick={() => file.current.click()} className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl bg-[#fdf6ef] text-slate-600 ring-1 ring-dashed ring-[#e3c3a5] hover:bg-[#fbeee1]">
          {value ? (
            <img src={value} alt={`${label} preview`} className="h-full w-full object-cover" />
          ) : (
            <>
              <CloudUpload className="h-8 w-8 text-[#7a2e14]" />
              <span className="font-semibold">{state.busy ? 'Uploading…' : 'Choose a picture'}</span>
              <span className="text-sm">JPG, PNG or WebP · up to 5 MB · 2:1 looks best</span>
            </>
          )}
        </button>
        {value && !state.busy && (
          <button type="button" onClick={() => onChange('')} aria-label={`Remove ${label.toLowerCase()}`} className="absolute right-2 top-2 rounded-full bg-white p-1.5 text-slate-800 shadow ring-1 ring-black/10">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          choose(e.target.files[0]);
          e.target.value = '';
        }}
      />
      {state.error && <p className="mt-1 text-sm text-rose-600">{state.error}</p>}
    </div>
  );
}
