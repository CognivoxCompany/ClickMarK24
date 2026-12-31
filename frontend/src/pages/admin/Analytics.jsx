import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, Download, IndianRupee, Package, Sparkles, Star, Trophy } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { EmptyState, Toggle } from '../../components/ui';
import { SearchBox, SelectBox } from '../../components/admin/kit';
import { DateRange, Kpi, useReceived } from '../../components/admin/SalesPanels';
import { FilterPills, panel } from '../../components/admin/promo';
import { formatCurrency } from '../../lib/format';
import { downloadCsv, productSales } from '../../lib/sales';

const PAGE = 30;
const SORTS = {
  revenue: ['Revenue', (a, b) => b.revenue - a.revenue],
  qty: ['Pieces sold', (a, b) => b.qty - a.qty],
  orders: ['Orders', (a, b) => b.orders - a.orders],
  rating: ['Rating', (a, b) => (b.product?.rating || 0) - (a.product?.rating || 0) || (b.product?.ratingCount || 0) - (a.product?.ratingCount || 0)],
  name: ['Name A–Z', (a, b) => a.name.localeCompare(b.name)],
};

// Sales of every product, with the "Sponsored" switch (shown first in the app).
export default function Analytics() {
  const { products, categories, saveProduct } = useData();
  const [range, setRange] = useState({ from: '', to: '' });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('revenue');
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState('');
  const received = useReceived(range);

  const sales = useMemo(() => productSales(received, products), [received, products]);
  const revenue = sales.reduce((s, r) => s + r.revenue, 0);
  const sold = sales.reduce((s, r) => s + r.qty, 0);
  const best = sales[0]?.revenue > 0 ? sales[0] : null;
  const top = sales.filter((r) => r.revenue > 0).slice(0, 10);
  const match = { all: () => true, sponsored: (r) => r.product?.sponsored, unsold: (r) => r.product && !r.qty };
  const countOf = (id) => sales.filter(match[id]).length;
  const catName = (r) => categories.find((c) => c.id === r.product?.categoryId)?.name || (r.product ? 'Others' : 'Deleted product');
  const q = search.trim().toLowerCase();
  const rows = sales
    .filter(match[filter])
    .filter((r) => !q || r.name.toLowerCase().includes(q) || catName(r).toLowerCase().includes(q))
    .sort(SORTS[sort][1]);

  const toggle = async (r) => {
    setBusy(r.id);
    await saveProduct({ id: r.id, sponsored: !r.product.sponsored });
    setBusy('');
  };

  return (
    <div className="space-y-5">
      <DateRange value={range} onChange={setRange} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={IndianRupee} tone="bg-green-50 text-green-600" label="Revenue from products" value={formatCurrency(revenue)} sub="Before coupons, without delivery" />
        <Kpi icon={Package} tone="bg-[#fbe3d3] text-[#d9662a]" label="Pieces sold" value={sold.toLocaleString('en-IN')} sub={`in ${received.length} orders`} />
        <Kpi icon={Trophy} tone="bg-amber-50 text-amber-600" label="Best seller" value={best?.name || 'None yet'} sub={best ? formatCurrency(best.revenue) : ''} small />
        <Kpi icon={Sparkles} tone="bg-violet-50 text-violet-600" label="Sponsored products" value={countOf('sponsored')} sub={`${countOf('unsold')} not sold in these days`} />
      </div>

      <section className={panel}>
        <h2 className="text-lg font-bold text-slate-900">Top 10 products by revenue</h2>
        {top.length === 0 ? (
          <p className="py-10 text-center text-slate-500">No sales in these days.</p>
        ) : (
          <ol className="mt-4 space-y-2.5">
            {top.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
                <span className="truncate text-right text-slate-700" title={r.name}>
                  {r.name}
                </span>
                <span className="h-6 rounded-r-md bg-[#fa940c]" style={{ width: `${Math.max((r.revenue / top[0].revenue) * 100, 1)}%` }} />
                <span className="font-semibold tabular-nums text-slate-900">{formatCurrency(r.revenue)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
        <SearchBox value={search} onChange={setSearch} placeholder="Search product or category..." />
        <SelectBox icon={ArrowDownWideNarrow} value={sort} onChange={setSort} label="Sort by">
          {Object.entries(SORTS).map(([id, [label]]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SelectBox>
        <button
          type="button"
          onClick={() => downloadCsv('product-sales.csv', [['Product', 'Category', 'Orders', 'Pieces', 'Revenue', 'Rating', 'Ratings'], ...rows.map((r) => [r.name, catName(r), r.orders, r.qty, r.revenue, r.product?.rating || '', r.product?.ratingCount || 0])])}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
        >
          <Download className="h-5 w-5" /> Excel (CSV)
        </button>
      </div>
      <FilterPills
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setShown(PAGE);
        }}
        options={[
          { id: 'all', label: 'All products', count: sales.length },
          { id: 'sponsored', label: 'Sponsored', count: countOf('sponsored') },
          { id: 'unsold', label: 'Not sold', count: countOf('unsold') },
        ]}
      />

      <section className="overflow-hidden rounded-2xl bg-white/90 shadow-sm ring-1 ring-black/5">
        {rows.length === 0 ? (
          <EmptyState icon={Package} title="No products match" text="Try another filter or search." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.slice(0, shown).map((r) => {
              const share = revenue ? (r.revenue / revenue) * 100 : 0;
              return (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_110px_110px_150px_130px]">
                  <span className="flex min-w-0 items-center gap-3">
                    {r.product?.image ? <img src={r.product.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : <span className="h-11 w-11 shrink-0 rounded-xl bg-slate-100" />}
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-900">{r.name}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
                        {catName(r)}
                        {r.product?.ratingCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {r.product.rating} ({r.product.ratingCount})
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="text-right font-bold tabular-nums text-slate-900 md:order-2">{formatCurrency(r.revenue)}</span>
                  <span className="text-sm text-slate-700 md:order-1 md:text-right">
                    {r.qty} sold · {r.orders} {r.orders === 1 ? 'order' : 'orders'}
                  </span>
                  <span className="hidden items-center gap-2 md:order-3 md:flex" title="Share of revenue">
                    <span className="h-1.5 flex-1 rounded-full bg-slate-100">
                      <span className="block h-full rounded-full bg-[#fa940c]" style={{ width: `${share}%` }} />
                    </span>
                    <span className="w-12 text-right text-sm text-slate-600">{share.toFixed(1)}%</span>
                  </span>
                  <span className={`flex items-center justify-end gap-2 md:order-4 ${busy === r.id ? 'pointer-events-none opacity-50' : ''}`}>
                    {r.product && (
                      <>
                        <span className="text-sm text-slate-600">Sponsored</span>
                        <Toggle checked={Boolean(r.product.sponsored)} onChange={() => toggle(r)} label={`Sponsor ${r.name}`} />
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {shown < rows.length && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="w-full border-t border-slate-100 py-3 font-semibold text-slate-700 hover:bg-slate-50">
            Show more ({rows.length - shown} left)
          </button>
        )}
      </section>
    </div>
  );
}
