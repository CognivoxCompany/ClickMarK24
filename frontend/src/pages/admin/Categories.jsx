import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Ban, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Filter, GripVertical, ImagePlus, Layers, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, Textarea, Toggle } from '../../components/ui';
import { ResponsiveTable } from '../../components/admin/kit';

// Design: Admin_Ui/ClickMark24 Category Management Dashboard.png

const EMPTY = { name: '', description: '', emoji: '🛍️', image: '', active: true, sortOrder: 1 };
const PAGE_SIZE = 10;

const SORTS = {
  order: { label: 'Display Order', fn: (a, b) => a.sortOrder - b.sortOrder },
  name: { label: 'Name (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
  products: { label: 'Most Products', fn: (a, b) => b.productCount - a.productCount },
};

function CategoryImage({ category, className = 'h-16 w-24' }) {
  return category.image ? (
    <img src={category.image} alt={category.name} className={`${className} rounded-xl object-cover`} />
  ) : (
    <div className={`${className} flex items-center justify-center rounded-xl bg-[#fbe3d3] text-3xl`}>{category.emoji}</div>
  );
}

function SelectBox({ icon: Icon, value, onChange, children, label }) {
  return (
    <label className="relative block">
      <Icon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full appearance-none rounded-xl bg-white py-3 pl-12 pr-11 text-control text-slate-800 shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
    </label>
  );
}

function CategoryModal({ category, onClose, onSave }) {
  const { uploadImage } = useData();
  const [busy, setBusy] = useState(''); // '' | 'upload' | 'save'
  const [form, setForm] = useState(category);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setErrors({ ...errors, image: 'Image must be under 5 MB' });
    setBusy('upload');
    try {
      const url = await uploadImage(file, 'categories');
      setForm((f) => ({ ...f, image: url }));
      setErrors((x) => ({ ...x, image: undefined }));
    } catch (err) {
      setErrors((x) => ({ ...x, image: err.message }));
    } finally {
      setBusy('');
    }
  };

  const save = async () => {
    if (form.name.trim().length < 2) return setErrors({ name: 'Enter at least 2 letters' });
    setBusy('save');
    await onSave({ ...form, name: form.name.trim(), description: form.description.trim(), sortOrder: Number(form.sortOrder) || 1 });
    setBusy('');
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={category.id ? 'Edit category' : 'Add new category'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(busy)}>
            {busy === 'save' ? 'Saving…' : category.id ? 'Save changes' : 'Add category'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <CategoryImage category={form} className="h-20 w-28" />
          <div className="space-y-1">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
              <ImagePlus className="h-4 w-4" /> {busy === 'upload' ? 'Uploading…' : form.image ? 'Change image' : 'Upload image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onImage} disabled={Boolean(busy)} />
            </label>
            {form.image && (
              <button type="button" onClick={() => setForm({ ...form, image: '' })} className="block text-sm text-rose-600 hover:underline">
                Remove image
              </button>
            )}
            {errors.image && <p className="text-xs text-rose-600">{errors.image}</p>}
          </div>
        </div>
        <Field label="Name" error={errors.name}>
          <Input value={form.name} onChange={set('name')} autoFocus placeholder="e.g. Clothing" />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={form.description} onChange={set('description')} placeholder="Short description" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Icon (emoji)" hint="Used when there is no image">
            <Input value={form.emoji} onChange={set('emoji')} maxLength={4} />
          </Field>
          <Field label="Display order">
            <Input type="number" min="1" value={form.sortOrder} onChange={set('sortOrder')} />
          </Field>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Active (visible in app)</span>
          <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" />
        </div>
      </div>
    </Modal>
  );
}

export default function Categories() {
  const { categories, products, saveCategory, reorderCategories, deleteCategory } = useData();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('order');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [dragId, setDragId] = useState(null);

  // Dashboard "Add Category" quick action opens the form via ?new=1.
  const openNew = () => setEditing({ ...EMPTY, sortOrder: categories.length + 1 });
  useEffect(() => {
    if (params.get('new') !== '1') return;
    setParams({}, { replace: true });
    openNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const productCount = (id) => products.filter((p) => p.categoryId === id).length;
  const activeCount = categories.filter((c) => c.active).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((c) => ({ ...c, productCount: productCount(c.id) }))
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .filter((c) => statusFilter === 'all' || (statusFilter === 'active' ? c.active : !c.active))
      .sort(SORTS[sort].fn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, products, query, sort, statusFilter]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  // Drag a row onto another to change display order (only when sorted by display order).
  const canDrag = sort === 'order' && !query && statusFilter === 'all';
  const dropOn = (targetId) => {
    if (!dragId || dragId === targetId) return;
    const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    const from = ordered.findIndex((c) => c.id === dragId);
    const to = ordered.findIndex((c) => c.id === targetId);
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    reorderCategories(ordered.map((c) => c.id));
    setDragId(null);
  };

  const statCards = [
    { label: 'Total Categories', value: categories.length, icon: Layers, tone: 'bg-[#fbe3d3] text-[#d9662a]', bg: 'from-[#fdf0e6] to-white' },
    { label: 'Active Categories', value: activeCount, icon: CheckCircle2, tone: 'bg-green-100 text-green-600', bg: 'from-green-50 to-white' },
    { label: 'Inactive Categories', value: categories.length - activeCount, icon: Ban, tone: 'bg-rose-100 text-rose-500', bg: 'from-rose-50 to-white' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-center">
        {statCards.map(({ label, value, icon: Icon, tone, bg }) => (
          <div key={label} className={`flex items-center gap-5 rounded-2xl bg-gradient-to-r ${bg} p-5 shadow-sm ring-1 ring-black/5`}>
            <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
              <Icon className="h-9 w-9" strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-lead text-slate-800">{label}</p>
              <p className="text-4xl font-bold text-slate-900">{value}</p>
            </div>
          </div>
        ))}
        <button
          onClick={openNew}
          className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-7 py-4 text-lg font-semibold text-white shadow-md hover:bg-brand-700"
        >
          <Plus className="h-6 w-6" /> Add New Category
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search category by name..."
            className="w-full rounded-xl bg-white py-3 pl-12 pr-4 text-control shadow-sm ring-1 ring-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
        </label>
        <div className="lg:w-80">
          <SelectBox icon={ArrowUpDown} value={sort} onChange={setSort} label="Sort categories">
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                Sort by: {v.label}
              </option>
            ))}
          </SelectBox>
        </div>
        <div className="lg:w-64">
          <SelectBox icon={Filter} value={statusFilter} onChange={setStatusFilter} label="Filter by status">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </SelectBox>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white/90 p-2 shadow-sm ring-1 ring-black/5">
        {visible.length === 0 ? (
          <EmptyState icon={Layers} title="No categories found" text="Change the search or filter, or add a new category." />
        ) : (
          <ResponsiveTable className="min-w-full text-control">
              <thead>
                <tr className="bg-slate-100 text-left text-slate-900">
                  <th className="rounded-l-xl px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 text-center font-semibold">Products</th>
                  <th className="px-4 py-3 text-center font-semibold">Display Order</th>
                  <th className="px-4 py-3 text-center font-semibold">Status</th>
                  <th className="rounded-r-xl px-4 py-3 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((c, i) => (
                  <tr
                    key={c.id}
                    draggable={canDrag}
                    onDragStart={() => setDragId(c.id)}
                    onDragOver={(e) => canDrag && e.preventDefault()}
                    onDrop={() => dropOn(c.id)}
                    onDragEnd={() => setDragId(null)}
                    className={`${dragId === c.id ? 'opacity-40' : ''} ${c.active ? '' : 'opacity-70'}`}
                  >
                    <td className="px-4 py-3 text-slate-800">{(current - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-4">
                        <CategoryImage category={c} />
                        <div>
                          <p className="text-lg font-bold text-slate-900">{c.name}</p>
                          <span className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-[#fbe9dc] px-2 py-0.5 text-sm font-medium text-[#7a2e14]">
                            {c.emoji} {c.name}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-slate-800">{c.description || <span className="text-slate-400">—</span>}</td>
                    <td className="px-4 py-3">
                      <span className="flex items-center justify-center gap-2 font-semibold text-slate-900">
                        <Package className="h-5 w-5" strokeWidth={1.8} /> {c.productCount}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center justify-center gap-3">
                        <GripVertical className={`h-5 w-5 ${canDrag ? 'cursor-grab text-slate-700' : 'text-slate-300'}`} aria-label="Drag to reorder" />
                        <span className="min-w-12 rounded-lg bg-slate-100 px-3 py-1.5 text-center font-semibold text-slate-900">{c.sortOrder}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center justify-center gap-2">
                        <Toggle checked={c.active} onChange={(v) => saveCategory({ id: c.id, active: v })} label={`${c.name} active`} />
                        <span className={`w-20 rounded-md px-2 py-1 text-center font-semibold ${c.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                          {c.active ? 'Active' : 'Inactive'}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex justify-center gap-3">
                        <button onClick={() => setEditing(c)} className="rounded-xl p-2.5 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50" aria-label={`Edit ${c.name}`}>
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button onClick={() => setToDelete(c)} className="rounded-xl bg-rose-50 p-2.5 text-rose-600 ring-1 ring-rose-100 hover:bg-rose-100" aria-label={`Delete ${c.name}`}>
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-slate-700">
          {rows.length ? `Showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)} of ${rows.length} categories` : 'No categories'}
          {canDrag && rows.length > 1 && <span className="ml-2 text-sm text-slate-500">· Drag rows to change display order</span>}
        </p>
        <div className="flex items-center gap-2">
          <button onClick={() => setPage(current - 1)} disabled={current === 1} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 disabled:opacity-40" aria-label="Previous page">
            <ChevronLeft className="h-5 w-5" />
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={`h-11 min-w-11 rounded-xl px-3 font-semibold shadow-sm ring-1 ${p === current ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-800 ring-slate-200'}`}
            >
              {p}
            </button>
          ))}
          <button onClick={() => setPage(current + 1)} disabled={current === pages} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 disabled:opacity-40" aria-label="Next page">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {editing && (
        <CategoryModal
          category={editing}
          onClose={() => setEditing(null)}
          onSave={async (c) => {
            if (await saveCategory(c)) setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete category"
        message={
          toDelete && productCount(toDelete.id) > 0
            ? `"${toDelete.name}" has ${productCount(toDelete.id)} products. They will stay but have no category. Consider making the category inactive instead.`
            : `Delete "${toDelete?.name}"? This cannot be undone.`
        }
        onConfirm={() => deleteCategory(toDelete.id)}
      />
    </div>
  );
}
