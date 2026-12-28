import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, CheckCircle2, Copy, Filter, LayoutGrid, Megaphone, Package, PackageX, Pencil, Plus, Trash2 } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { ConfirmDialog, EmptyState, Toggle } from '../../components/ui';
import { BigStat, CategoryChip, Pagination, SearchBox, SelectBox, tableCard, theadRow, ResponsiveTable } from '../../components/admin/kit';
import { formatCurrency } from '../../lib/format';

// Design: Admin_Ui/ClickMark24 Product Management Dashboard-1.png (stat trends from Dashboard-2)

const PAGE_SIZE = 10;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const SORTS = {
  latest: { label: 'Latest Added', fn: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0) },
  oldest: { label: 'Oldest First', fn: (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0) },
  name: { label: 'Name (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
  priceLow: { label: 'Price: Low to High', fn: (a, b) => a.price - b.price },
  priceHigh: { label: 'Price: High to Low', fn: (a, b) => b.price - a.price },
};

const addedOn = (iso) =>
  iso
    ? new Date(iso)
        .toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
        .replace(' at', ',')
        .replace(/am|pm/, (m) => m.toUpperCase())
    : '—';

export function ProductImage({ product, category, className = 'h-12 w-16' }) {
  const src = product.image || category?.image;
  return src ? (
    <img src={src} alt={product.name} className={`${className} shrink-0 rounded-lg object-cover`} />
  ) : (
    <span className={`${className} flex shrink-0 items-center justify-center rounded-lg bg-[#fbe3d3] text-2xl`}>{category?.emoji || '🛍️'}</span>
  );
}

export default function Products() {
  const { products, categories, saveProduct, deleteProduct } = useData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [sort, setSort] = useState('latest');
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState(null);
  const [now] = useState(() => Date.now());

  const catOf = (id) => categories.find((c) => c.id === id);
  const inStock = products.filter((p) => p.available).length;
  const addedThisWeek = products.filter((p) => p.createdAt && now - new Date(p.createdAt) < WEEK);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q))
      .filter((p) => categoryId === 'all' || p.categoryId === categoryId)
      .filter((p) => availability === 'all' || (availability === 'in' ? p.available : !p.available))
      .sort(SORTS[sort].fn);
  }, [products, query, categoryId, availability, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  const duplicate = (p) => {
    // eslint-disable-next-line no-unused-vars
    const { id, ...rest } = p;
    saveProduct({ ...rest, name: `${p.name} (Copy)`, available: false, sponsored: false });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-center">
        <BigStat label="Total Products" value={products.length} trend={addedThisWeek.length} icon={Package} tone="bg-[#fbe3d3] text-[#d9662a]" bg="from-[#fdf0e6] to-white" />
        <BigStat label="Active Products" value={inStock} trend={addedThisWeek.filter((p) => p.available).length} icon={CheckCircle2} tone="bg-green-100 text-green-600" bg="from-green-50 to-white" />
        <BigStat label="Out of Stock" value={products.length - inStock} icon={PackageX} tone="bg-rose-100 text-rose-500" bg="from-rose-50 to-white" />
        <button
          onClick={() => navigate('/admin/products/new')}
          className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-7 py-4 text-lg font-semibold text-white shadow-md hover:bg-brand-700"
        >
          <Plus className="h-6 w-6" /> Add New Product
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="md:col-span-3 xl:col-span-1">
          <SearchBox value={query} onChange={resetPage(setQuery)} placeholder="Search product by name..." />
        </div>
        <SelectBox icon={LayoutGrid} value={categoryId} onChange={resetPage(setCategoryId)} label="Filter by category">
          <option value="all">All Categories</option>
          {[...categories]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </SelectBox>
        <SelectBox icon={Filter} value={availability} onChange={resetPage(setAvailability)} label="Filter by availability">
          <option value="all">All Availability</option>
          <option value="in">In Stock</option>
          <option value="out">Out of Stock</option>
        </SelectBox>
        <SelectBox icon={ArrowUpDown} value={sort} onChange={setSort} label="Sort products">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </SelectBox>
      </div>

      <div className={tableCard}>
        {visible.length === 0 ? (
          <EmptyState icon={Package} title="No products found" text="Change the search or filters, or add a new product." />
        ) : (
          <ResponsiveTable className="min-w-full text-[15px]">
              <thead>
                <tr className={theadRow}>
                  <th className="rounded-l-xl px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Availability</th>
                  <th className="px-4 py-3 font-semibold">Added On</th>
                  <th className="rounded-r-xl px-4 py-3 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((p, i) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2 text-slate-800">{(current - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <ProductImage product={p} category={catOf(p.categoryId)} />
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                            {p.name}
                            {p.sponsored && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Sponsored</span>}
                            {p.deliveryIncluded && <span className="rounded-md bg-green-50 px-1.5 py-0.5 text-xs font-semibold text-green-700">Delivery included</span>}
                          </p>
                          {p.sizes?.length > 0 && <p className="text-sm text-slate-600">Sizes: {p.sizes.map((s) => s.name).join(', ')}</p>}
                          <p className="max-w-56 truncate text-sm text-slate-700 2xl:max-w-sm">{p.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      <CategoryChip category={catOf(p.categoryId)} />
                    </td>
                    <td className="px-4 py-2 text-lg font-bold text-slate-900">{formatCurrency(p.price)}</td>
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2">
                        <Toggle checked={p.available} onChange={(v) => saveProduct({ id: p.id, available: v })} label={`${p.name} in stock`} />
                        <span className={`whitespace-nowrap rounded-md px-2 py-0.5 font-semibold ${p.available ? 'bg-green-100 text-green-700' : 'bg-rose-50 text-rose-600'}`}>
                          {p.available ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-slate-800">{addedOn(p.createdAt)}</td>
                    <td className="px-4 py-2">
                      <span className="flex justify-center gap-2">
                        <button onClick={() => navigate(`/admin/products/${p.id}/edit`)} className="rounded-xl p-2.5 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50" aria-label={`Edit ${p.name}`}>
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => saveProduct({ id: p.id, sponsored: !p.sponsored })}
                          className={`rounded-xl p-2.5 shadow-sm ring-1 ${p.sponsored ? 'bg-amber-400 text-slate-900 ring-amber-400' : 'text-slate-800 ring-slate-200 hover:bg-slate-50'}`}
                          aria-pressed={Boolean(p.sponsored)}
                          aria-label={`Sponsor ${p.name}`}
                          title={p.sponsored ? 'Stop sponsoring' : 'Sponsor: show first in the app'}
                        >
                          <Megaphone className="h-5 w-5" />
                        </button>
                        <button onClick={() => duplicate(p)} className="rounded-xl p-2.5 text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50" aria-label={`Duplicate ${p.name}`} title="Duplicate">
                          <Copy className="h-5 w-5" />
                        </button>
                        <button onClick={() => setToDelete(p)} className="rounded-xl bg-rose-50 p-2.5 text-rose-600 ring-1 ring-rose-100 hover:bg-rose-100" aria-label={`Delete ${p.name}`}>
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

      <Pagination page={current} pages={pages} total={rows.length} pageSize={PAGE_SIZE} noun="products" onPage={setPage} />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete product"
        message={`Delete "${toDelete?.name}"? Past orders keep their item names. To hide it for now, mark it Out of Stock instead.`}
        onConfirm={() => deleteProduct(toDelete.id)}
      />
    </div>
  );
}
