import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, EyeOff, LayoutGrid, Minus, Package, PackageX, Pencil, Plus, RotateCcw } from 'lucide-react';
import { EmptyState, ProductThumb, Toggle } from '../../components/ui';
import { SearchBox, SelectBox } from '../../components/admin/kit';
import { FilterPills, Pill, panel, primaryBtn } from '../../components/admin/promo';
import { useData } from '../../context/DataContext';
import { formatCurrency } from '../../lib/format';

const LOW_STOCK_AT = 3;
const MAX = 9999;
const counted = (p) => typeof p.stock === 'number';
const statusOf = (p) => (!p.available || p.stock === 0 ? 'out' : !p.active ? 'hidden' : !counted(p) ? 'free' : p.stock <= LOW_STOCK_AT ? 'low' : 'ok');
const STATUS = {
  out: ['rose', 'Out of stock'],
  low: ['amber', 'Low stock'],
  hidden: ['slate', 'Hidden'],
  ok: ['green', 'In stock'],
  free: ['green', 'Not counted'],
};
const ORDER = ['out', 'low', 'hidden', 'ok', 'free'];

// − [ 12 ] +   Saves on Enter / leaving the box, and half a second after the last − or + click. Esc cancels.
function StockStepper({ product, onSave }) {
  const saved = counted(product) ? String(product.stock) : '';
  const [draft, setDraft] = useState(null); // null = show the saved count
  const timer = useRef(null);
  const latest = useRef(null);
  const value = draft ?? saved;

  const commit = async (text) => {
    clearTimeout(timer.current);
    latest.current = null;
    if (text !== saved) await onSave(product.id, text === '' ? null : Math.min(MAX, Number(text)));
    // Keep a newer edit made while this one was being saved.
    if (latest.current === null) setDraft(null);
  };
  const step = (by) => {
    const next = String(Math.min(MAX, Math.max(0, Number(value) + by)));
    setDraft(next);
    latest.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(next), 500);
  };
  const btn = 'flex h-10 w-10 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100 disabled:opacity-30';

  return (
    <span className="inline-flex items-center rounded-xl bg-white p-0.5 ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-accent-500">
      <button type="button" className={btn} disabled={value === '' || Number(value) <= 0} onClick={() => step(-1)} aria-label={`One less ${product.name}`}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        value={value}
        inputMode="numeric"
        placeholder="—"
        aria-label={`Pieces of ${product.name} in stock`}
        className="w-14 bg-transparent text-center font-bold text-slate-900 focus:outline-none"
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          clearTimeout(timer.current);
          latest.current = e.target.value.replace(/\D/g, '').slice(0, 4);
          setDraft(latest.current);
        }}
        onBlur={() => draft !== null && commit(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur();
          if (e.key === 'Escape') {
            clearTimeout(timer.current);
            latest.current = null;
            setDraft(null);
          }
        }}
      />
      <button type="button" className={btn} disabled={value === '' || Number(value) >= MAX} onClick={() => step(1)} aria-label={`One more ${product.name}`}>
        <Plus className="h-4 w-4" />
      </button>
    </span>
  );
}

export default function Inventory() {
  const { products, categories, saveProduct, setStock, refreshProducts } = useData();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [busy, setBusy] = useState(false);
  const refreshRef = useRef(refreshProducts);
  useEffect(() => {
    refreshRef.current = refreshProducts;
  }, [refreshProducts]);

  // Orders change the counts: fresh numbers on opening the page and every 30 seconds.
  useEffect(() => {
    refreshRef.current();
    const t = setInterval(() => !document.hidden && refreshRef.current(), 30_000);
    return () => clearInterval(t);
  }, []);

  const refresh = async () => {
    setBusy(true);
    await refreshProducts();
    setBusy(false);
  };

  const count = (id) => (id === 'all' ? products.length : id === 'ok' ? products.filter((p) => ['ok', 'free'].includes(statusOf(p))).length : products.filter((p) => statusOf(p) === id).length);
  const catOf = (id) => categories.find((c) => c.id === id);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .map((p) => ({ p, status: statusOf(p) }))
      .filter(({ p, status }) => (filter === 'all' || status === filter || (filter === 'ok' && status === 'free')) && (categoryId === 'all' || p.categoryId === categoryId) && (!q || p.name.toLowerCase().includes(q)))
      .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.p.name.localeCompare(b.p.name));
  }, [products, query, categoryId, filter]);

  const tiles = [
    ['all', 'Total products', Package, 'bg-[#fbe3d3] text-[#7a2e14]'],
    ['low', `Low stock (≤ ${LOW_STOCK_AT})`, AlertTriangle, 'bg-amber-100 text-amber-700'],
    ['out', 'Out of stock', PackageX, 'bg-rose-100 text-rose-600'],
    ['hidden', 'Hidden from app', EyeOff, 'bg-slate-100 text-slate-600'],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-slate-700">Type a number to start counting a product: every order takes from it, and at 0 it shows as out of stock. Empty the box to stop counting.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={refresh} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60">
            <RotateCcw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <Link to="/admin/products" className={primaryBtn}>
            <Pencil className="h-4 w-4" /> Add / edit products
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tiles.map(([id, label, Icon, tone]) => (
          <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id} className={`flex items-center gap-3 rounded-2xl bg-white/90 p-4 text-left shadow-sm ring-1 hover:bg-white ${filter === id ? 'ring-2 ring-accent-500' : 'ring-black/5'}`}>
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold text-slate-900">{count(id)}</span>
              <span className="block text-sm text-slate-600">{label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
        <SearchBox value={query} onChange={setQuery} placeholder="Search product by name..." />
        <SelectBox icon={LayoutGrid} value={categoryId} onChange={setCategoryId} label="Filter by category">
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectBox>
      </div>
      <FilterPills
        value={filter}
        onChange={setFilter}
        options={[
          ['all', 'All'],
          ['low', 'Low'],
          ['out', 'Out'],
          ['hidden', 'Hidden'],
          ['ok', 'In stock'],
        ].map(([id, label]) => ({ id, label, count: count(id) }))}
      />

      <div className={`${panel} !p-0`}>
        {rows.length === 0 ? (
          <EmptyState icon={Boxes} title="No products found" text="Change the search or filters." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map(({ p, status }) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
                <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
                  <ProductThumb product={p} emoji={catOf(p.categoryId)?.emoji} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{p.name}</p>
                    <p className="truncate text-sm text-slate-600">
                      {catOf(p.categoryId)?.name || 'No category'} · {formatCurrency(p.price)}
                    </p>
                  </div>
                </div>
                <span className="w-28">
                  <Pill tone={STATUS[status][0]}>{STATUS[status][1]}</Pill>
                </span>
                <StockStepper product={p} onSave={setStock} />
                <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Toggle checked={p.active} onChange={(active) => saveProduct({ id: p.id, active })} label={`Show ${p.name} in the app`} /> In app
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
