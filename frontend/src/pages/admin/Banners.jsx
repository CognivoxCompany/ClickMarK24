import { useRef, useState } from 'react';
import { Images, Pencil, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../../components/ui';
import { FormError, ImageField, Labeled, ListState, Pill, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { useData } from '../../context/DataContext';
import { reasonOf, useAdminList } from '../../lib/useAdminList';

const EMPTY = { image: '', displayOrder: '0', active: true, categoryId: '' };

export default function Banners() {
  const { categories } = useData();
  const { items, error, load, create, update, remove } = useAdminList('/api/admin/banners');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const formRef = useRef(null);
  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const list = [...(items || [])].sort((a, b) => a.displayOrder - b.displayOrder || b.createdAt.localeCompare(a.createdAt));
  const category = (id) => categories.find((c) => c.id === id);

  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
    setFormError('');
  };
  const edit = (b) => {
    setForm({ image: b.image, displayOrder: String(b.displayOrder), active: b.active, categoryId: category(b.categoryId) ? b.categoryId : '' });
    setEditing(b.id);
    setFormError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.image) return setFormError('Add a banner image');
    setFormError('');
    setBusy(true);
    const body = { image: form.image, displayOrder: Math.max(0, Math.round(Number(form.displayOrder) || 0)), active: form.active, categoryId: form.categoryId || null };
    try {
      await (editing ? update(editing, body) : create(body));
      reset();
    } catch (err) {
      setFormError(reasonOf(err));
    }
    setBusy(false);
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[400px_1fr]">
      <form ref={formRef} onSubmit={submit} noValidate className={`${panel} scroll-mt-24 space-y-4`}>
        <h2 className="text-xl font-bold text-slate-900">{editing ? 'Edit banner' : 'New banner'}</h2>
        <ImageField label="Banner image" folder="banners" value={form.image} onChange={(image) => set({ image })} />
        <div className="grid grid-cols-2 gap-4">
          <Labeled label="Display order" hint="Lowest first">
            <input className={inputCls} type="number" min="0" inputMode="numeric" value={form.displayOrder} onChange={(e) => set({ displayOrder: e.target.value })} />
          </Labeled>
          <Labeled label="Status">
            <select className={inputCls} value={form.active ? 'on' : 'off'} onChange={(e) => set({ active: e.target.value === 'on' })}>
              <option value="on">Active</option>
              <option value="off">Inactive</option>
            </select>
          </Labeled>
        </div>
        <Labeled label="Opens category" hint="Tapping the banner in the app opens this category.">
          <select className={inputCls} value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">Nothing (picture only)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </option>
            ))}
          </select>
        </Labeled>
        <FormError>{formError}</FormError>
        <div className="flex gap-3">
          <button disabled={busy} className={`${primaryBtn} flex-1`}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create banner'}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="rounded-xl px-5 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
              Cancel
            </button>
          )}
        </div>
      </form>

      <ListState items={items} error={error} onRetry={load}>
        {!list.length ? (
          <div className={panel}>
            <EmptyState icon={Images} title="No banners yet" text="Add one with the form. It appears at the top of the slider on the app's home screen." />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((b) => (
              <div key={b.id} className={`${panel} ${editing === b.id ? 'ring-2 ring-accent-500' : ''}`}>
                <div className="relative">
                  <img src={b.image} alt={`Banner ${b.displayOrder}`} className={`aspect-[2/1] w-full rounded-xl object-cover ${b.active ? '' : 'opacity-50 grayscale'}`} />
                  <span className="absolute left-2 top-2 rounded-lg bg-slate-900/75 px-2.5 py-1 text-sm font-semibold text-white">Order: {b.displayOrder}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Pill tone={b.active ? 'green' : 'slate'}>{b.active ? 'Active' : 'Inactive'}</Pill>
                    <span className="truncate text-sm text-slate-600">{category(b.categoryId) ? `Opens ${category(b.categoryId).name}` : 'Picture only'}</span>
                  </div>
                  <span className="flex shrink-0 gap-1">
                    <button onClick={() => edit(b)} aria-label="Edit banner" className="rounded-xl p-2 text-slate-800 hover:bg-slate-100">
                      <Pencil className="h-5 w-5" />
                    </button>
                    <button onClick={() => setToDelete(b)} aria-label="Delete banner" className="rounded-xl p-2 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ListState>
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete banner?"
        message="It disappears from the app. To hide it for now, set it to Inactive instead."
        onConfirm={() => {
          if (editing === toDelete.id) reset();
          remove(toDelete.id).catch((e) => setFormError(reasonOf(e)));
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
