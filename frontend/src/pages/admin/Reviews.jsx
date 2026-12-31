import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Star, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../../components/ui';
import { SearchBox } from '../../components/admin/kit';
import { FilterPills, FormError, ListState, Pill, panel } from '../../components/admin/promo';
import { useAdminApi } from '../../lib/useAdminApi';
import { reasonOf } from '../../lib/useAdminList';
import { useData } from '../../context/DataContext';

const PAGE = 30;

export function Stars({ value }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-[18px] w-[18px] ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
      ))}
    </span>
  );
}

export default function Reviews() {
  const { call } = useAdminApi();
  const { refreshProducts } = useData();
  const [q, setQ] = useState('');
  const [rating, setRating] = useState(0); // 0 = all
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(null);
  const latest = useRef(0);

  const load = async (page = 1) => {
    const mine = (latest.current += 1);
    setError('');
    try {
      const r = await call(`/api/admin/reviews?limit=${PAGE}&page=${page}${rating ? `&rating=${rating}` : ''}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`);
      // An answer to an older search must not replace a newer one.
      if (mine === latest.current) setData((d) => (page > 1 && d ? { ...r, items: [...d.items, ...r.items.filter((x) => !d.items.some((y) => y.id === x.id))] } : r));
    } catch (e) {
      if (mine === latest.current) setError(reasonOf(e));
    }
  };
  useEffect(() => {
    const t = setTimeout(() => load(), q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, rating]);

  const change = async (review, fn) => {
    setBusy(review.id);
    setError('');
    try {
      await fn();
      refreshProducts(); // the product's average has changed
    } catch (e) {
      setError(reasonOf(e));
    }
    setBusy('');
  };
  const toggle = (r) =>
    change(r, async () => {
      const saved = await call(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: { hidden: !r.hidden } });
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === r.id ? saved : x)) }));
    });
  const remove = (r) =>
    change(r, async () => {
      await call(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
      await load();
    });

  const counts = data?.counts || {};
  const all = Object.values(counts).reduce((s, n) => s + n, 0);
  return (
    <div className="space-y-5">
      <div className={`${panel} grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_auto]`}>
        <SearchBox value={q} onChange={setQ} placeholder="Search customer, product, order or words..." />
        <FilterPills value={rating} onChange={setRating} options={[{ id: 0, label: 'All ratings', count: all }, ...[5, 4, 3, 2, 1].map((n) => ({ id: n, label: `${n} ★`, count: counts[n] || 0 }))]} />
      </div>
      {data?.average > 0 && (
        <p className="text-slate-700">
          Average <b className="text-slate-900">{data.average}</b> out of 5 from {all} {all === 1 ? 'review' : 'reviews'}
        </p>
      )}
      {data && <FormError>{error}</FormError>}
      <ListState items={data?.items} error={error} onRetry={() => load()}>
        {data?.items.length === 0 ? (
          <div className={panel}>
            <EmptyState icon={Star} title={q || rating ? 'No reviews match' : 'No reviews yet'} text={q || rating ? 'Try another rating or search.' : 'Customers can rate the products of a delivered order in the app.'} />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data?.items.map((r) => (
              <article key={r.id} className={`${panel} flex flex-col ${r.hidden ? 'bg-slate-100/90' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold text-slate-900">{r.customerName}</h2>
                    <p className="text-sm text-slate-600">
                      {new Date(r.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                      <Link to={`/admin/orders/${r.orderId}`} className="hover:underline">
                        #{r.orderId}
                      </Link>
                    </p>
                  </div>
                  <span className="max-w-[45%] rounded-lg bg-[#fdf0e6] px-2.5 py-1 text-right text-sm font-semibold text-[#7a2e14]">{r.productName}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Stars value={r.rating} />
                  {r.hidden && <Pill>Hidden in the app</Pill>}
                </div>
                <p className={`mt-3 flex-1 whitespace-pre-line break-words ${r.text ? 'text-slate-800' : 'text-slate-500'}`}>{r.text || 'Only a rating, no words.'}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                  <button type="button" disabled={busy === r.id} onClick={() => toggle(r)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white py-2.5 font-semibold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
                    {r.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} {r.hidden ? 'Show' : 'Hide'}
                  </button>
                  <button type="button" disabled={busy === r.id} onClick={() => setDeleting(r)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-50 py-2.5 font-semibold text-rose-700 ring-1 ring-rose-100 hover:bg-rose-100 disabled:opacity-50">
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        {data && data.items.length < data.total && (
          <button type="button" onClick={() => load(Math.floor(data.items.length / PAGE) + 1)} className="w-full rounded-xl bg-white py-3 font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
            Show more ({data.total - data.items.length} left)
          </button>
        )}
      </ListState>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this review?"
        message="It is removed for good and the product's rating is worked out again. To only take it out of the app, use Hide."
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          const r = deleting;
          setDeleting(null);
          remove(r);
        }}
      />
    </div>
  );
}
