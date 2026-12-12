import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, CloudUpload, Eye, FileText, Heart, Minus, Plus, Save, ShoppingCart, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { EmptyState, Toggle } from '../../components/ui';
import { formatCurrency } from '../../lib/format';

// Design: Admin_Ui/ClickMark24 Masala Chai Product Dashboard.png

const EMPTY = { name: '', categoryId: '', price: '', description: '', image: '', available: true, active: true };
const MAX_MB = 5;

const card = 'rounded-2xl bg-white/90 p-6 shadow-sm ring-1 ring-black/5';
const inputCls = 'w-full rounded-xl bg-white px-4 py-3 text-[17px] text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500';

function Label({ children, error }) {
  return (
    <p className="mb-2 text-[17px] font-semibold text-slate-900">
      {children} <span className="text-rose-600">*</span>
      {error && <span className="ml-2 text-sm font-normal text-rose-600">{error}</span>}
    </p>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const { products, categories, saveProduct } = useData();
  const navigate = useNavigate();
  const existing = id ? products.find((p) => p.id === id) : null;
  const [form, setForm] = useState(existing || EMPTY);
  const [errors, setErrors] = useState({});
  const [previewQty, setPreviewQty] = useState(1);
  const [liked, setLiked] = useState(false);

  if (id && !existing) {
    return (
      <div className={card}>
        <EmptyState title="Product not found" />
        <p className="text-center">
          <Link to="/admin/products" className="font-medium text-brand-600 hover:underline">
            Back to products
          </Link>
        </p>
      </div>
    );
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const cat = categories.find((c) => c.id === form.categoryId);
  const previewImage = form.image || cat?.image;

  const onImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setErrors({ ...errors, image: 'Use JPG, PNG or WebP' });
    if (file.size > MAX_MB * 1024 * 1024) return setErrors({ ...errors, image: `Max ${MAX_MB} MB` });
    // Preview only. Later this file will be uploaded to image storage via the API.
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, image: reader.result }));
    reader.readAsDataURL(file);
    setErrors({ ...errors, image: undefined });
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.image) errs.image = 'Add an image';
    if (!form.name.trim()) errs.name = 'Required';
    if (!form.categoryId) errs.categoryId = 'Choose one';
    if (!form.description.trim()) errs.description = 'Required';
    if (!(Number(form.price) > 0)) errs.price = 'Enter a price above 0';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveProduct({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      createdAt: form.createdAt || new Date().toISOString(),
    });
    navigate('/admin/products');
  };

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_440px]">
      <section className={card}>
        <h2 className="mb-5 flex items-center gap-3 border-b border-slate-200 pb-4 text-2xl font-bold text-slate-900">
          <FileText className="h-8 w-8 text-[#7a2e14]" strokeWidth={1.6} /> Product Information
        </h2>

        <div className="grid gap-6 lg:grid-cols-[430px_1fr]">
          <div>
            <Label error={errors.image}>Product Image</Label>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <div className="relative h-56 rounded-xl border-2 border-dashed border-slate-200 p-2">
                {form.image ? (
                  <>
                    <img src={form.image} alt="Product" className="h-full w-full rounded-lg object-cover" />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, image: '' })}
                      className="absolute right-4 top-4 rounded-full bg-white p-1.5 text-slate-900 shadow hover:bg-slate-100"
                      aria-label="Remove image"
                    >
                      <X className="h-5 w-5" strokeWidth={2.5} />
                    </button>
                  </>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-lg bg-slate-50 text-5xl">{cat?.emoji || '🍵'}</div>
                )}
              </div>
              <label className="flex h-56 w-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center hover:border-accent-500 hover:bg-[#fdf6ef]">
                <CloudUpload className="h-10 w-10 text-slate-600" strokeWidth={1.5} />
                <span className="text-lg font-medium text-slate-800">{form.image ? 'Change Image' : 'Upload Image'}</span>
                <span className="text-sm text-slate-600">
                  JPG, PNG or WebP
                  <br />
                  (Max {MAX_MB} MB)
                </span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onImage} />
              </label>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <Label error={errors.name}>Product Name</Label>
              <input value={form.name} onChange={set('name')} placeholder="e.g. Masala Chai" className={inputCls} autoFocus={!existing} />
            </div>
            <div>
              <Label error={errors.categoryId}>Category</Label>
              <label className="relative block">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl">{cat?.emoji || '📂'}</span>
                <select value={form.categoryId} onChange={set('categoryId')} className={`${inputCls} appearance-none pl-12 pr-11 font-medium`}>
                  <option value="">Choose category</option>
                  {[...categories]
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.active ? '' : ' (inactive)'}
                      </option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-800" />
              </label>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <Label error={errors.description}>Product Description</Label>
          <textarea value={form.description} onChange={set('description')} rows={3} placeholder="What is in it, how it tastes…" className={`${inputCls} resize-y`} />
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <Label error={errors.price}>Selling Price (₹)</Label>
            <div className="flex overflow-hidden rounded-xl bg-white ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-accent-500">
              <span className="flex items-center border-r border-slate-300 px-4 text-xl text-slate-900">₹</span>
              <input
                inputMode="numeric"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value.replace(/[^\d]/g, '') })}
                placeholder="0"
                className="w-full px-4 py-3 text-[17px] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <Label>Availability</Label>
            <div className={`flex items-center gap-4 rounded-xl px-4 py-3 ${form.available ? 'bg-green-50' : 'bg-rose-50'}`}>
              <Toggle checked={form.available} onChange={(v) => setForm({ ...form, available: v })} label="Available" />
              <span className={`text-[17px] font-medium ${form.available ? 'text-green-800' : 'text-rose-700'}`}>
                {form.available ? 'Available (In Stock)' : 'Not Available (Out of Stock)'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={() => navigate('/admin/products')}
            className="flex items-center gap-2 rounded-xl bg-white px-10 py-3 text-lg font-semibold text-[#7a2e14] ring-1 ring-[#d9a58a] hover:bg-[#fdf6ef]"
          >
            <ArrowLeft className="h-5 w-5" /> Cancel
          </button>
          <button type="submit" className="flex items-center gap-3 rounded-xl bg-brand-600 px-16 py-3 text-lg font-semibold text-white shadow-md hover:bg-brand-700">
            <Save className="h-6 w-6" /> {existing ? 'Save Changes' : 'Save Product'}
          </button>
        </div>
      </section>

      {/* Live preview of the customer app card */}
      <aside className={`${card} h-fit`}>
        <div className="mb-5 flex items-start gap-3 border-b border-slate-200 pb-4">
          <Eye className="mt-1 h-8 w-8 text-[#7a2e14]" strokeWidth={1.6} />
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Product Preview</h2>
            <p className="text-slate-700">This is how your product will look to customers.</p>
          </div>
        </div>
        <div className="relative">
          {previewImage ? (
            <img src={previewImage} alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-[#fbe3d3] text-7xl">🍵</div>
          )}
          <button type="button" onClick={() => setLiked(!liked)} className="absolute right-3 top-3 rounded-full bg-white p-2.5 shadow" aria-label="Favourite (preview)">
            <Heart className={`h-6 w-6 ${liked ? 'fill-rose-600 text-rose-600' : 'text-[#7a2e14]'}`} />
          </button>
          {!form.available && <span className="absolute left-3 top-3 rounded-lg bg-rose-600 px-3 py-1 text-sm font-semibold text-white">Out of Stock</span>}
        </div>
        <p className="mt-4 text-3xl font-bold text-slate-900">{form.name || 'Product name'}</p>
        <p className="mt-1 text-3xl font-bold text-[#7a2e14]">{formatCurrency(Number(form.price) || 0)}</p>
        <p className="mt-2 line-clamp-2 text-lg text-slate-700">{form.description || 'Product description will appear here.'}</p>
        <div className="mt-5 flex gap-4">
          <div className="flex items-center gap-4 rounded-xl px-2 py-2 ring-1 ring-slate-200">
            <button type="button" onClick={() => setPreviewQty(Math.max(1, previewQty - 1))} className="rounded-full bg-slate-100 p-1.5" aria-label="Less (preview)">
              <Minus className="h-5 w-5" />
            </button>
            <span className="w-5 text-center text-xl">{previewQty}</span>
            <button type="button" onClick={() => setPreviewQty(previewQty + 1)} className="rounded-full bg-slate-100 p-1.5" aria-label="More (preview)">
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <button type="button" disabled={!form.available} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-lg font-semibold text-white disabled:opacity-50">
            <ShoppingCart className="h-6 w-6" /> Add to Cart
          </button>
        </div>
      </aside>
    </form>
  );
}
