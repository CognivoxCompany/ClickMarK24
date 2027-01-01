import { useState } from 'react';
import { BellRing, Pencil, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../../components/ui';
import { FormError, Labeled, ListState, Pill, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { reasonOf, useAdminList } from '../../lib/useAdminList';

const EMPTY = { title: '', message: '', type: 'info', audience: 'customers', expiresAt: '' };
const TYPES = { info: ['sky', 'Announcement'], offer: ['green', 'Offer'], alert: ['amber', 'Alert'] };
const AUDIENCES = { customers: 'Customers', delivery: 'Delivery staff', vendors: 'Vendors', everyone: 'Everyone' };
const audienceOf = (n) => AUDIENCES[n.audience] || AUDIENCES.customers;
const when = (iso) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
// The value of a datetime-local field, in this computer's time.
const localValue = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function NotificationForm({ editing, onSave, onCancel }) {
  const [form, setForm] = useState(editing ? { title: editing.title, message: editing.message, type: editing.type, audience: editing.audience || 'customers', expiresAt: localValue(editing.expiresAt) } : EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const set = (change) => setForm((f) => ({ ...f, ...change }));

  const save = async () => {
    setAsking(false);
    setBusy(true);
    try {
      await onSave({ ...form, title: form.title.trim(), message: form.message.trim(), expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null });
      setForm(EMPTY);
    } catch (e) {
      setError(reasonOf(e));
    }
    setBusy(false);
  };
  const submit = (e) => {
    e.preventDefault();
    const problem = form.title.trim().length < 2 ? 'Enter a title' : form.message.trim().length < 2 ? 'Enter a message' : form.expiresAt && new Date(form.expiresAt) <= new Date() ? 'The end time is in the past' : '';
    setError(problem);
    if (problem) return;
    if (editing) save();
    else setAsking(true); // a push can't be taken back
  };

  return (
    <div className="xl:sticky xl:top-24">
    <form onSubmit={submit} noValidate className={`${panel} space-y-4`}>
      <h2 className="text-xl font-bold text-slate-900">{editing ? 'Edit notification' : 'Send a notification'}</h2>
      <Labeled label="Send to" hint={form.audience === 'delivery' ? 'Delivery staff see it under the bell on their page.' : undefined}>
        <select className={inputCls} value={form.audience} onChange={(e) => set({ audience: e.target.value })}>
          {Object.entries(AUDIENCES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Title">
        <input className={inputCls} value={form.title} maxLength={80} placeholder="Weekend sale" onChange={(e) => set({ title: e.target.value })} />
      </Labeled>
      <Labeled label="Message" hint={`${form.message.length} / 500`}>
        <textarea className={inputCls} rows={4} value={form.message} maxLength={500} placeholder="Up to 30% off on snacks till Sunday." onChange={(e) => set({ message: e.target.value })} />
      </Labeled>
      <Labeled label="Type">
        <select className={inputCls} value={form.type} onChange={(e) => set({ type: e.target.value })}>
          {Object.entries(TYPES).map(([id, [, label]]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Remove from the app after (optional)">
        <input type="datetime-local" className={inputCls} value={form.expiresAt} onChange={(e) => set({ expiresAt: e.target.value })} />
      </Labeled>
      <FormError>{error}</FormError>
      <div className="flex gap-2">
        {editing && (
          <button type="button" onClick={onCancel} className="rounded-xl bg-white px-5 py-3 font-semibold text-slate-700 ring-1 ring-slate-300">
            Cancel
          </button>
        )}
        <button disabled={busy} className={`${primaryBtn} flex-1`}>
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Send notification'}
        </button>
      </div>
      {editing && <p className="text-sm text-slate-600">This changes the list in the app. Phones are not notified again.</p>}
    </form>
    {/* Outside the form: inside it, "Send" would submit the form again and reopen this box. */}
    <ConfirmDialog open={asking} danger={false} title={`Send to ${AUDIENCES[form.audience].toLowerCase()}?`} message={`"${form.title}" will be sent to ${form.audience === 'everyone' ? 'every customer, vendor and delivery person' : `all ${AUDIENCES[form.audience].toLowerCase()}`}. It can't be taken back.`} confirmLabel="Send" onClose={() => setAsking(false)} onConfirm={save} />
    </div>
  );
}

export default function Notifications() {
  const { items, error, load, create, update, remove } = useAdminList('/api/admin/notifications');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [problem, setProblem] = useState('');
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <NotificationForm
        key={editing?.id || 'new'}
        editing={editing}
        onCancel={() => setEditing(null)}
        onSave={async (body) => {
          if (!editing) return create(body);
          await update(editing.id, body);
          setEditing(null);
        }}
      />
      <div className="space-y-3">
        <FormError>{problem}</FormError>
        <ListState items={items} error={error} onRetry={load}>
          {items?.length === 0 && (
            <div className={panel}>
              <EmptyState icon={BellRing} title="Nothing sent yet" text="Notifications you send show here and in the apps." />
            </div>
          )}
          {items?.map((n) => {
            const [tone, label] = TYPES[n.type];
            const ended = n.expiresAt && new Date(n.expiresAt) <= new Date();
            return (
              <article key={n.id} className={panel}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-lg font-bold text-slate-900">{n.title}</h3>
                  <span className="flex shrink-0 gap-1.5">
                    {ended && <Pill>Ended</Pill>}
                    <Pill>{audienceOf(n)}</Pill>
                    <Pill tone={tone}>{label}</Pill>
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-slate-700">{n.message}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                  <span>
                    Sent {when(n.createdAt)}
                    {n.expiresAt && ` · ${ended ? 'ended' : 'until'} ${when(n.expiresAt)}`}
                  </span>
                  <span className="flex gap-1">
                    <button type="button" onClick={() => setEditing(n)} aria-label={`Edit ${n.title}`} className="rounded-lg p-2 text-slate-700 hover:bg-slate-100">
                      <Pencil className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => setDeleting(n)} aria-label={`Delete ${n.title}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </span>
                </div>
              </article>
            );
          })}
        </ListState>
      </div>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this notification?"
        message="It disappears from the list in the app. Phones that already got it keep it."
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const n = deleting;
          setDeleting(null);
          setProblem('');
          if (editing?.id === n.id) setEditing(null);
          try {
            await remove(n.id);
          } catch (e) {
            setProblem(reasonOf(e));
          }
        }}
      />
    </div>
  );
}
