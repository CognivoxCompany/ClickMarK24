import { useMemo, useRef, useState } from 'react';
import { Gift, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState, ProductThumb } from '../../components/ui';
import { FormError, ImageField, Labeled, ListState, Pill, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { useData } from '../../context/DataContext';
import { dayKey, dayText, reasonOf, useAdminList } from '../../lib/useAdminList';
import { formatCurrency } from '../../lib/format';

const EMPTY = { title: '', price: '', pickCount: '3', startDate: '', endDate: '', image: '', productIds: [] };
const STATE = { live: ['green', 'Live'], scheduled: ['sky', 'Scheduled'], paused: ['amber', 'Paused'], expired: ['slate', 'Expired'] };
const stateOf = (o) => (o.endDate < dayKey() ? 'expired' : !o.active ? 'paused' : o.startDate > dayKey() ? 'scheduled' : 'live');

export default function Offers() {
  const { products, categories } = useData();
  const { items, error, load, create, update, remove } = useAdminList('/api/admin/combos');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const formRef = useRef(null);
  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const attempt = (fn) => fn.then(() => setProblem('')).catch((e) => setProblem(reasonOf(e)));
  const emoji = (p) => categories.find((c) => c.id === p.categoryId)?.emoji;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => (p.active || form.productIds.includes(p.id)) && (!q || p.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search, form.productIds]);

  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
    setFormError('');
    setSearch('');
  };
  const edit = (o) => {
    const known = new Set(products.map((p) => p.id)); // leave out products deleted since
    setForm({ ...EMPTY, ...o, price: String(o.price), pickCount: String(o.pickCount), productIds: o.productIds.filter((id) => known.has(id)) });
    setEditing(o.id);
    setFormError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const toggle = (id) => set({ productIds: form.productIds.includes(id) ? form.productIds.filter((x) => x !== id) : [...form.productIds, id] });

  const submit = async (e) => {
    e.preventDefault();
    const price = Number(form.price);
    const pickCount = Number(form.pickCount);
    const wrong =
      form.title.trim().length < 2 ? 'Enter a title' : !(price >= 1) ? 'Enter the combo price' : !(pickCount >= 1) ? 'Enter how many products to pick' : !form.startDate || !form.endDate ? 'Choose the start and end dates' : form.endDate < form.startDate ? 'The end date is before the start date' : form.productIds.length < pickCount ? `Choose at least ${pickCount} products` : '';
    setFormError(wrong);
    if (wrong) return;
    setBusy(true);
    const { title, startDate, endDate, image, productIds } = form;
    const body = { title, price, pickCount, startDate, endDate, image, productIds };
    try {
      await (editing ? update(editing, body) : create(body));
      reset();
    } catch (err) {
      setFormError(reasonOf(err));
    }
    setBusy(false);
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[420px_1fr]">
      <form ref={formRef} onSubmit={submit} noValidate className={`${panel} scroll-mt-24 space-y-4`}>
        <div>
          <h2 className="text-xl font-bold text-slate-900">{editing ? 'Edit combo offer' : 'New combo offer'}</h2>
          <p className="text-slate-600">Customers pick a set number of products for one price.</p>
        </div>
        <Labeled label="Title">
          <input className={inputCls} value={form.title} maxLength={80} placeholder="Any 3 snacks combo" onChange={(e) => set({ title: e.target.value })} />
        </Labeled>
        <div className="grid grid-cols-2 gap-4">
          <Labeled label="Combo price (₹)">
            <input className={inputCls} type="number" min="1" inputMode="numeric" value={form.price} placeholder="199" onChange={(e) => set({ price: e.target.value })} />
          </Labeled>
          <Labeled label="Products to pick">
            <input className={inputCls} type="number" min="1" max="20" inputMode="numeric" value={form.pickCount} onChange={(e) => set({ pickCount: e.target.value })} />
          </Labeled>
          <Labeled label="Starts">
            <input className={inputCls} type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </Labeled>
          <Labeled label="Ends">
            <input className={inputCls} type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => set({ endDate: e.target.value })} />
          </Labeled>
        </div>
        <ImageField label="Offer image" optional folder="offers" value={form.image} onChange={(image) => set({ image })} />
        <div>
          <p className="mb-1.5 flex justify-between text-[15px] font-semibold text-slate-900">
            Products to choose from <span className="text-[#7a2e14]">{form.productIds.length} selected</span>
          </p>
          <input type="search" className={inputCls} value={search} placeholder="Search products" aria-label="Search products" onChange={(e) => setSearch(e.target.value)} />
          <div className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl ring-1 ring-slate-200">
            {shown.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#5c2809]" checked={form.productIds.includes(p.id)} onChange={() => toggle(p.id)} />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="shrink-0 text-sm text-slate-500">{formatCurrency(p.price)}</span>
              </label>
            ))}
            {!shown.length && <p className="px-3 py-6 text-center text-slate-500">No products found</p>}
          </div>
        </div>
        <FormError>{formError}</FormError>
        <div className="flex gap-3">
          <button disabled={busy} className={`${primaryBtn} flex-1`}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create offer'}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="rounded-xl px-5 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="min-w-0 space-y-4">
        <FormError>{problem}</FormError>
        <ListState items={items} error={error} onRetry={load}>
          {!items?.length ? (
            <div className={panel}>
              <EmptyState icon={Gift} title="No combo offers yet" text="Create one with the form to show it in the app." />
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {items.map((o) => {
                const state = stateOf(o);
                const chosen = o.productIds.map((id) => products.find((p) => p.id === id)).filter(Boolean);
                return (
                  <div key={o.id} className={`${panel} flex flex-col ${editing === o.id ? 'ring-2 ring-accent-500' : ''}`}>
                    {o.image && <img src={o.image} alt="" className="mb-4 aspect-[2/1] w-full rounded-xl object-cover" />}
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 break-words text-lg font-bold text-slate-900">{o.title}</h3>
                      <Pill tone={STATE[state][0]}>{STATE[state][1]}</Pill>
                    </div>
                    <p className="mt-1 text-slate-700">
                      <span className="text-xl font-bold text-[#7a2e14]">{formatCurrency(o.price)}</span> · pick any {o.pickCount} of {chosen.length} products
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {dayText(o.startDate)} – {dayText(o.endDate)}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {chosen.slice(0, 5).map((p) => (
                        <span key={p.id} title={p.name}>
                          <ProductThumb product={p} emoji={emoji(p)} />
                        </span>
                      ))}
                      {chosen.length > 5 && <span className="text-sm font-semibold text-slate-500">+{chosen.length - 5}</span>}
                    </div>
                    <div className="mt-auto flex flex-wrap gap-2 pt-4 text-sm font-semibold">
                      {state !== 'expired' && (
                        <button onClick={() => attempt(update(o.id, { active: !o.active }))} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50">
                          {o.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {o.active ? 'Pause' : 'Resume'}
                        </button>
                      )}
                      <button onClick={() => edit(o)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50">
                        <Pencil className="h-4 w-4" /> Edit
                      </button>
                      <button onClick={() => setToDelete(o)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ListState>
      </div>
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete combo offer?"
        message={`"${toDelete?.title}" disappears from the app. Past orders are not changed. To stop it for now, pause it instead.`}
        onConfirm={() => {
          if (editing === toDelete.id) reset();
          attempt(remove(toDelete.id));
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
