import { useState } from 'react';
import { Copy, Check, TicketPercent, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState, Toggle } from '../../components/ui';
import { FilterPills, FormError, Labeled, ListState, Pill, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { dayKey, dayText, reasonOf, useAdminList } from '../../lib/useAdminList';
import { formatCurrency } from '../../lib/format';

const EMPTY = { title: '', code: '', discountType: 'percentage', discountValue: '', minimumOrder: '', expiryDate: '', notify: false };
const offText = (c) => (c.discountType === 'percentage' ? `${c.discountValue || 0}% off` : `${formatCurrency(c.discountValue)} off`);
const minText = (c) => (Number(c.minimumOrder) > 0 ? `On orders above ${formatCurrency(c.minimumOrder)}` : 'No minimum order');
const stateOf = (c) => (c.expiryDate < dayKey() ? 'expired' : c.active ? 'active' : 'paused');
const STATE = { active: ['green', 'Active'], paused: ['amber', 'Paused'], expired: ['slate', 'Expired'] };

function CouponForm({ onCreate }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (change) => setForm((f) => ({ ...f, ...change }));

  const submit = async (e) => {
    e.preventDefault();
    const value = Number(form.discountValue);
    const problem =
      form.title.trim().length < 2 ? 'Enter a title' : form.code.length < 3 ? 'Enter a code of at least 3 letters or numbers' : !(value >= 1) ? 'Enter the discount' : form.discountType === 'percentage' && value > 100 ? 'A percentage discount can be at most 100' : !form.expiryDate ? 'Choose the last valid date' : '';
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await onCreate({ ...form, discountValue: value, minimumOrder: Number(form.minimumOrder) || 0 });
      setForm(EMPTY);
    } catch (err) {
      setError(reasonOf(err));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} noValidate className={`${panel} space-y-4 xl:sticky xl:top-24`}>
      <h2 className="text-xl font-bold text-slate-900">New coupon</h2>
      <div className="rounded-xl border-2 border-dashed border-[#e3b48c] bg-[#fdf6ef] p-4">
        <p className="flex flex-wrap items-center justify-between gap-2">
          <span className="break-all font-bold tracking-wider text-[#7a2e14]">{form.code || 'CODE'}</span>
          <span className="text-lg font-bold text-slate-900">{form.discountValue ? offText(form) : 'Discount'}</span>
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {form.title || 'Coupon title'} · {minText(form)}
        </p>
      </div>
      <Labeled label="Title">
        <input className={inputCls} value={form.title} maxLength={80} placeholder="Welcome offer" onChange={(e) => set({ title: e.target.value })} />
      </Labeled>
      <Labeled label="Code">
        <input className={inputCls} value={form.code} maxLength={30} placeholder="WELCOME50" autoCapitalize="characters" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} />
      </Labeled>
      <div>
        <p className="mb-1.5 text-[15px] font-semibold text-slate-900">Discount</p>
        <div className="flex gap-2">
          <div className="flex shrink-0 rounded-xl bg-slate-100 p-1" role="group" aria-label="Discount type">
            {[
              ['percentage', '%', 'Percentage'],
              ['flat', '₹', 'Rupees'],
            ].map(([id, sign, name]) => (
              <button key={id} type="button" aria-label={name} aria-pressed={form.discountType === id} onClick={() => set({ discountType: id })} className={`w-11 rounded-lg py-1.5 font-bold ${form.discountType === id ? 'bg-white text-[#7a2e14] shadow-sm' : 'text-slate-500'}`}>
                {sign}
              </button>
            ))}
          </div>
          <input className={inputCls} type="number" min="1" inputMode="numeric" aria-label="Discount value" value={form.discountValue} placeholder={form.discountType === 'percentage' ? '10' : '50'} onChange={(e) => set({ discountValue: e.target.value })} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Minimum order (₹)">
          <input className={inputCls} type="number" min="0" inputMode="numeric" value={form.minimumOrder} placeholder="0" onChange={(e) => set({ minimumOrder: e.target.value })} />
        </Labeled>
        <Labeled label="Valid till">
          <input className={inputCls} type="date" min={dayKey()} value={form.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} />
        </Labeled>
      </div>
      <label className="flex items-start gap-2.5 text-[15px] text-slate-800">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#5c2809]" checked={form.notify} onChange={(e) => set({ notify: e.target.checked })} />
        Send a notification about this coupon to all customers
      </label>
      <FormError>{error}</FormError>
      <button disabled={busy} className={`${primaryBtn} w-full`}>
        {busy ? 'Creating…' : 'Create coupon'}
      </button>
    </form>
  );
}

function CopyCode({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  return (
    <button onClick={copy} aria-label={`Copy code ${code}`} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-dashed border-[#e3b48c] bg-[#fdf6ef] px-3 py-1.5 font-bold tracking-wider text-[#7a2e14]">
      <span className="truncate">{code}</span> {copied ? <Check className="h-4 w-4 shrink-0 text-green-600" /> : <Copy className="h-4 w-4 shrink-0" />}
    </button>
  );
}

export default function Coupons() {
  const { items, error, load, create, update, remove } = useAdminList('/api/admin/coupons');
  const [filter, setFilter] = useState('all');
  const [toDelete, setToDelete] = useState(null);
  const [problem, setProblem] = useState('');
  const list = items || [];
  const attempt = (fn) => fn.then(() => setProblem('')).catch((e) => setProblem(reasonOf(e)));
  const count = (id) => (id === 'all' ? list.length : list.filter((c) => stateOf(c) === id).length);
  const rows = list.filter((c) => filter === 'all' || stateOf(c) === filter);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
      <CouponForm onCreate={create} />
      <div className="min-w-0 space-y-4">
        <FilterPills value={filter} onChange={setFilter} options={['all', 'active', 'paused', 'expired'].map((id) => ({ id, label: id === 'all' ? 'All' : STATE[id][1], count: count(id) }))} />
        <FormError>{problem}</FormError>
        <ListState items={items} error={error} onRetry={load}>
          {rows.length === 0 ? (
            <div className={panel}>
              <EmptyState icon={TicketPercent} title={list.length ? 'No coupons here' : 'No coupons yet'} text={list.length ? 'Choose another filter.' : 'Create your first coupon with the form.'} />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {rows.map((c) => {
                const state = stateOf(c);
                return (
                  <div key={c.id} className={`${panel} ${state === 'active' ? '' : 'opacity-80'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <CopyCode code={c.code} />
                      <Pill tone={STATE[state][0]}>{STATE[state][1]}</Pill>
                    </div>
                    <p className="mt-3 text-2xl font-bold text-slate-900">{offText(c)}</p>
                    <p className="break-words text-slate-700">{c.title}</p>
                    <p className="mt-2 text-sm text-slate-500">
                      {minText(c)} · Valid till {dayText(c.expiryDate)} · Used {c.usedCount} {c.usedCount === 1 ? 'time' : 'times'}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      {state === 'expired' ? (
                        <span className="text-sm text-slate-500">Expired</span>
                      ) : (
                        <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                          <Toggle checked={c.active} onChange={(active) => attempt(update(c.id, { active }, 'PATCH'))} label={`${c.code} active`} /> {c.active ? 'Active' : 'Paused'}
                        </span>
                      )}
                      <button onClick={() => setToDelete(c)} aria-label={`Delete ${c.code}`} className="rounded-xl p-2 text-rose-600 hover:bg-rose-50">
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ListState>
      </div>
      <ConfirmDialog open={Boolean(toDelete)} title="Delete coupon?" message={`Customers can't use ${toDelete?.code} any more. To stop it for now, pause it instead.`} onConfirm={() => attempt(remove(toDelete.id))} onClose={() => setToDelete(null)} />
    </div>
  );
}
