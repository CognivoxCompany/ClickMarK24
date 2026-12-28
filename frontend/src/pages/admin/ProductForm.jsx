import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bike, ChevronDown, CloudUpload, Eye, FileText, Heart, Megaphone, Minus, Plus, Ruler, Save, ShoppingCart, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { EmptyState, Toggle } from '../../components/ui';
import { formatCurrency } from '../../lib/format';

// Design: Admin_Ui/ClickMark24 Masala Chai Product Dashboard.png

const EMPTY = { name: '', categoryId: '', price: '', description: '', images: [], sizes: [], sponsored: false, deliveryIncluded: false, available: true, active: true };
const MAX_MB = 5;
const MAX_PHOTOS = 6;
const SIZE_PRESETS = [['S', 'M', 'L', 'XL', 'XXL'], ['1', '2', '3']];

// Products saved before multiple photos have only `image`.
const toForm = (p) => ({
  ...EMPTY,
  ...p,
  categoryId: p.categoryId || '',
  images: p.images?.length ? p.images : p.image ? [p.image] : [],
  sizes: (p.sizes || []).map((s) => ({ ...s, price: s.price ?? '' })),
});

const card = 'rounded-2xl bg-white/90 p-6 shadow-sm ring-1 ring-black/5';
const inputCls = 'w-full rounded-xl bg-white px-4 py-3 text-[17px] text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500';

function Label({ children, error, required = true }) {
  return (
    <p className="mb-2 text-[17px] font-semibold text-slate-900">
      {children} {required && <span className="text-rose-600">*</span>}
      {error && <span className="ml-2 text-sm font-normal text-rose-600">{error}</span>}
    </p>
  );
}

// Sizes the customer picks from. An empty price means the product's own price.
function SizesEditor({ sizes, price, error, onChange }) {
  const [custom, setCustom] = useState('');
  const has = (name) => sizes.some((s) => s.name.toLowerCase() === name.toLowerCase());
  const add = (names) => {
    const fresh = names.map((n) => n.trim()).filter((n, i, all) => n && !has(n) && all.indexOf(n) === i);
    if (fresh.length) onChange([...sizes, ...fresh.map((name) => ({ name: name.slice(0, 20), price: '', available: true }))]);
  };
  const addCustom = () => {
    add(custom.split(','));
    setCustom('');
  };
  const edit = (i, change) => onChange(sizes.map((s, x) => (x === i ? { ...s, ...change } : s)));

  return (
    <div className="mt-6 rounded-xl p-4 ring-1 ring-slate-200">
      <p className="flex flex-wrap items-center gap-2 text-[17px] font-semibold text-slate-900">
        <Ruler className="h-5 w-5 text-[#7a2e14]" /> Sizes <span className="text-sm font-normal text-slate-500">(optional: leave empty if there is only one size)</span>
        {error && <span className="text-sm font-normal text-rose-600">{error}</span>}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {SIZE_PRESETS.map((names) => (
          <button key={names.join()} type="button" onClick={() => add(names)} className="rounded-lg bg-[#fdf0e1] px-3 py-1.5 text-sm font-semibold text-[#7a2e14] ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]">
            + {names.join(', ')}
          </button>
        ))}
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault(); // don't submit the product form
            addCustom();
          }}
          placeholder="Your own, e.g. 250 g, 500 g"
          aria-label="Your own sizes"
          className="min-w-44 flex-1 rounded-lg px-3 py-1.5 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-500"
        />
        <button type="button" onClick={addCustom} className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-slate-300 hover:bg-slate-50">
          Add
        </button>
      </div>
      {sizes.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100">
          {sizes.map((s, i) => (
            <li key={s.name} className="flex flex-wrap items-center gap-3 py-2">
              <span className="min-w-14 rounded-lg bg-slate-100 px-3 py-1.5 text-center font-bold text-slate-900">{s.name}</span>
              <label className="flex items-center gap-1 text-slate-700">
                ₹
                <input
                  inputMode="numeric"
                  value={s.price}
                  onChange={(e) => edit(i, { price: e.target.value.replace(/[^\d]/g, '') })}
                  placeholder={String(price || 0)}
                  aria-label={`Price of size ${s.name}`}
                  className="w-24 rounded-lg px-3 py-1.5 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </label>
              <span className="flex items-center gap-2 text-sm text-slate-700">
                <Toggle checked={s.available} onChange={(v) => edit(i, { available: v })} label={`Size ${s.name} in stock`} /> {s.available ? 'In stock' : 'Out of stock'}
              </span>
              <button type="button" onClick={() => onChange(sizes.filter((_, x) => x !== i))} className="ml-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" aria-label={`Remove size ${s.name}`}>
                <X className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {sizes.length > 0 && <p className="mt-1 text-sm text-slate-500">Leave a price empty to use the selling price.</p>}
    </div>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const { products, categories, saveProduct, uploadImage } = useData();
  const navigate = useNavigate();
  const existing = id ? products.find((p) => p.id === id) : null;
  const [form, setForm] = useState(() => (existing ? toForm(existing) : EMPTY));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState(0); // photo open in the preview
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
  const previewImage = form.images[Math.min(shown, form.images.length - 1)] || cat?.image;

  const onPhotos = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) return setErrors({ ...errors, image: 'Use JPG, PNG or WebP' });
    if (files.some((f) => f.size > MAX_MB * 1024 * 1024)) return setErrors({ ...errors, image: `Max ${MAX_MB} MB each` });
    const room = MAX_PHOTOS - form.images.length;
    setErrors({ ...errors, image: files.length > room ? `Only ${MAX_PHOTOS} photos: the first ${room} were added` : undefined });
    setUploading(true);
    try {
      for (const file of files.slice(0, room)) {
        const url = await uploadImage(file, 'products');
        setForm((f) => ({ ...f, images: [...f.images, url] }));
      }
    } catch (err) {
      setErrors((x) => ({ ...x, image: err.message }));
    } finally {
      setUploading(false);
    }
  };
  const removePhoto = (i) => setForm({ ...form, images: form.images.filter((_, x) => x !== i) });
  const makeMain = (i) => setForm({ ...form, images: [form.images[i], ...form.images.filter((_, x) => x !== i)] });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Required';
    if (!form.categoryId) errs.categoryId = 'Choose one';
    if (!(Number(form.price) > 0)) errs.price = 'Enter a price above 0';
    if (form.sizes.some((s) => s.price !== '' && !(Number(s.price) > 0))) errs.sizes = 'A size price must be above 0';
    setErrors(errs);
    if (Object.keys(errs).length || uploading) return;
    setSaving(true);
    const saved = await saveProduct({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      sizes: form.sizes.map((s) => ({ ...s, price: s.price === '' ? null : Number(s.price) })),
    });
    setSaving(false);
    if (saved) navigate('/admin/products');
  };

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_440px]">
      <section className={card}>
        <h2 className="mb-5 flex items-center gap-3 border-b border-slate-200 pb-4 text-2xl font-bold text-slate-900">
          <FileText className="h-8 w-8 text-[#7a2e14]" strokeWidth={1.6} /> Product Information
        </h2>

        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <Label error={errors.image} required={false}>
              Product Photos <span className="text-sm font-normal text-slate-500">({form.images.length}/{MAX_PHOTOS})</span>
            </Label>
            <div className="grid grid-cols-3 gap-3">
              {form.images.map((src, i) => (
                <div key={src} className={`relative h-28 overflow-hidden rounded-xl ring-1 ${i === 0 ? 'ring-2 ring-accent-500' : 'ring-slate-200'}`}>
                  <img src={src} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removePhoto(i)} className="absolute right-1.5 top-1.5 rounded-full bg-white p-1 text-slate-900 shadow hover:bg-slate-100" aria-label={`Remove photo ${i + 1}`}>
                    <X className="h-4 w-4" strokeWidth={2.5} />
                  </button>
                  {i === 0 ? (
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-xs font-semibold text-white">Main photo</span>
                  ) : (
                    <button type="button" onClick={() => makeMain(i)} className="absolute inset-x-0 bottom-0 bg-white/90 py-0.5 text-center text-xs font-semibold text-slate-800 hover:bg-white">
                      Make main
                    </button>
                  )}
                </div>
              ))}
              {form.images.length < MAX_PHOTOS && (
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center hover:border-accent-500 hover:bg-[#fdf6ef]">
                  <CloudUpload className="h-7 w-7 text-slate-600" strokeWidth={1.5} />
                  <span className="text-sm font-medium text-slate-800">{uploading ? 'Uploading…' : 'Add photos'}</span>
                  <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onPhotos} disabled={uploading} />
                </label>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-500">
              JPG, PNG or WebP, max {MAX_MB} MB each. You can choose several at once.
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <Label error={errors.name}>Product Name</Label>
              <input value={form.name} onChange={set('name')} placeholder="e.g. Cotton T-Shirt" className={inputCls} autoFocus={!existing} />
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
          <Label required={false}>Product Description</Label>
          <textarea value={form.description} onChange={set('description')} rows={3} placeholder="Material, features, what is in the box…" className={`${inputCls} resize-y`} />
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
            <Label required={false}>Availability</Label>
            <div className={`flex items-center gap-4 rounded-xl px-4 py-3 ${form.available ? 'bg-green-50' : 'bg-rose-50'}`}>
              <Toggle checked={form.available} onChange={(v) => setForm({ ...form, available: v })} label="Available" />
              <span className={`text-[17px] font-medium ${form.available ? 'text-green-800' : 'text-rose-700'}`}>
                {form.available ? 'Available (In Stock)' : 'Not Available (Out of Stock)'}
              </span>
            </div>
          </div>
        </div>

        <SizesEditor sizes={form.sizes} price={form.price} error={errors.sizes} onChange={(sizes) => setForm({ ...form, sizes })} />

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-2 flex items-center gap-2 text-[17px] font-semibold text-slate-900">
              <Bike className="h-5 w-5 text-[#7a2e14]" /> Delivery Charge
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                [false, 'Excluded', 'Added at checkout'],
                [true, 'Included', 'Already in the price'],
              ].map(([value, title, text]) => (
                <button
                  key={title}
                  type="button"
                  aria-pressed={form.deliveryIncluded === value}
                  onClick={() => setForm({ ...form, deliveryIncluded: value })}
                  className={`rounded-xl px-3 py-2.5 text-left ring-1 ${form.deliveryIncluded === value ? 'bg-[#fdf0e6] ring-2 ring-accent-500' : 'bg-white ring-slate-300 hover:bg-slate-50'}`}
                >
                  <span className="block font-semibold text-slate-900">{title}</span>
                  <span className="block text-sm text-slate-600">{text}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-sm text-slate-500">The charge is skipped when every item in the cart is "Included".</p>
          </div>
          <div>
            <p className="mb-2 flex items-center gap-2 text-[17px] font-semibold text-slate-900">
              <Megaphone className="h-5 w-5 text-[#7a2e14]" /> Sponsored
            </p>
            <div className={`flex items-center gap-4 rounded-xl px-4 py-3 ${form.sponsored ? 'bg-amber-50' : 'bg-slate-50'}`}>
              <Toggle checked={form.sponsored} onChange={(v) => setForm({ ...form, sponsored: v })} label="Sponsored" />
              <span className="text-[17px] font-medium text-slate-800">{form.sponsored ? 'Shown first with a "Sponsored" badge' : 'Not sponsored'}</span>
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
          <button type="submit" disabled={saving || uploading} className="flex items-center gap-3 rounded-xl bg-brand-600 px-16 py-3 text-lg font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60">
            <Save className="h-6 w-6" /> {saving ? 'Saving…' : existing ? 'Save Changes' : 'Save Product'}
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
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-[#fbe3d3] text-7xl">🛍️</div>
          )}
          <button type="button" onClick={() => setLiked(!liked)} className="absolute right-3 top-3 rounded-full bg-white p-2.5 shadow" aria-label="Favourite (preview)">
            <Heart className={`h-6 w-6 ${liked ? 'fill-rose-600 text-rose-600' : 'text-[#7a2e14]'}`} />
          </button>
          {form.sponsored && form.available && <span className="absolute left-3 top-3 rounded-lg bg-slate-900/80 px-3 py-1 text-sm font-semibold text-white">Sponsored</span>}
          {!form.available && <span className="absolute left-3 top-3 rounded-lg bg-rose-600 px-3 py-1 text-sm font-semibold text-white">Out of Stock</span>}
        </div>
        {form.images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto p-0.5">
            {form.images.map((src, i) => (
              <button key={src} type="button" onClick={() => setShown(i)} aria-label={`Show photo ${i + 1}`} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg ring-2 ${i === shown ? 'ring-accent-500' : 'ring-transparent'}`}>
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
        <p className="mt-4 text-3xl font-bold text-slate-900">{form.name || 'Product name'}</p>
        <p className="mt-1 text-3xl font-bold text-[#7a2e14]">{formatCurrency(Number(form.price) || 0)}</p>
        <p className="mt-2 line-clamp-2 text-lg text-slate-700">{form.description || 'Product description will appear here.'}</p>
        {form.sizes.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {form.sizes.map((s) => (
              <span key={s.name} className={`rounded-lg px-3 py-1 font-semibold ring-1 ${s.available ? 'ring-slate-300' : 'text-slate-400 line-through ring-slate-200'}`}>
                {s.name}
                {s.price !== '' && <span className="ml-1 font-normal text-slate-500">₹{s.price}</span>}
              </span>
            ))}
          </div>
        )}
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
