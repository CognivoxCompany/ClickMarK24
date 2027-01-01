import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowLeft, Mail, MessageCircle, Phone, Search } from 'lucide-react';
import ChatThread from '../../components/ChatThread';
import { Avatar } from '../../components/admin/kit';
import { FilterPills, FormError, Pill, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { useData } from '../../context/DataContext';
import { reasonOf } from '../../lib/useAdminList';
import { useAdminApi } from '../../lib/useAdminApi';
import { phoneFmt } from '../../lib/format';
import { chatDay as day, chatTime as time, useChatPolling as usePolling } from '../../lib/chat';

const QUICK = {
  customer: ['Hi! How can we help you?', "We're checking this for you.", 'Your order is on the way.', 'Sorry for the delay.', 'Your refund has been started.', 'Thanks for reaching out!'],
  delivery: ['Please call the customer once.', 'Wait, we are checking with the shop.', 'OK, go ahead.', 'Bring the order back to the store.', 'Sending someone to help you.'],
  vendor: ["We're checking this for you.", 'Please keep the order ready.', 'The delivery partner is on the way.', 'Your payout has been sent.', 'Please update your stock.'],
};
// Who writes: customers from the app, delivery staff from their page, vendors from the vendor app.
const ROLES = { delivery: ['sky', 'Delivery'], vendor: ['amber', 'Vendor'] };
const RoleTag = ({ role }) => ROLES[role] && <Pill tone={ROLES[role][0]}>{ROLES[role][1]}</Pill>;
const TABS = [
  ['chat', 'App chat', MessageCircle],
  ['email', 'Email', Mail],
  ['call', 'Call', Phone],
];

const nameOf = (c) => (c.role === 'vendor' && c.shopName) || c.name || (c.phone ? phoneFmt(c.phone) : 'Customer');
const matches = (c, q) => [c.name, c.shopName, c.phone, c.email].some((x) => x?.toLowerCase().includes(q));

function Conversation({ customer, onBack, onActivity }) {
  const { call, upload } = useAdminApi();
  const path = `/api/admin/support/${customer.id}`;
  const load = useCallback(() => call(path), [call, path]);
  const markRead = useCallback(() => call(`${path}/read`, { method: 'POST' }), [call, path]);
  const send = ({ text, file }) => (file ? upload(path, 'image', file, text ? { text } : {}) : call(path, { method: 'POST', body: { text } }));

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-3 sm:px-4">
        <button onClick={onBack} aria-label="Back to chats" className="rounded-full p-2 text-slate-700 hover:bg-slate-100">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar name={nameOf(customer)} seed={customer.id} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-bold text-slate-900">
            <span className="truncate">{nameOf(customer)}</span> <RoleTag role={customer.role} />
          </p>
          <p className="truncate text-sm text-slate-500">{[customer.role === 'vendor' && customer.name, customer.phone && phoneFmt(customer.phone), customer.email].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      <ChatThread me="admin" load={load} markRead={markRead} send={send} onActivity={onActivity} quick={QUICK[customer.role] || QUICK.customer} empty={`No messages yet. Send one to start a conversation with ${nameOf(customer)}.`} />
    </>
  );
}

function ChatTab() {
  const { customers, deliveryStaff, refreshUnreadChats } = useData();
  const { call } = useAdminApi();
  const [chats, setChats] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(useLocation().state?.chatWith || null); // opened from Delivery Staff or Vendors
  const [vendors, setVendors] = useState([]);

  const load = useCallback(async () => {
    try {
      setChats(await call('/api/admin/support'));
      setError('');
    } catch (e) {
      setError(reasonOf(e));
    }
  }, [call]);
  usePolling(load);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    call('/api/admin/vendors')
      .then((r) => setVendors(r.items))
      .catch(() => {}); // only needed to start a new chat with a vendor
  }, [call]);
  const people = useMemo(
    () => [...deliveryStaff.map((d) => ({ ...d, role: 'delivery' })), ...vendors.map((v) => ({ ...v, role: 'vendor' })), ...customers.map((c) => ({ ...c, role: 'customer' }))],
    [deliveryStaff, vendors, customers],
  );
  const activity = useCallback(() => {
    load();
    refreshUnreadChats();
  }, [load, refreshUnreadChats]);

  const list = chats || [];
  const q = query.trim().toLowerCase();
  const shown = list.filter((c) => (filter === 'all' || (filter === 'unread' ? c.unread : c.customer.role === filter)) && (!q || matches(c.customer, q)));
  const fresh = useMemo(() => {
    if (!q) return [];
    const known = new Set((chats || []).map((c) => c.customer.id));
    return people.filter((c) => c.active && !known.has(c.id) && matches(c, q)).slice(0, 20);
  }, [q, chats, people]);
  const open = (c) => {
    setSelected(c);
    setQuery('');
  };
  const row = (c) => `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${selected?.id === c.id ? 'bg-[#fbe9dc]' : 'hover:bg-slate-50'}`;

  return (
    <div className="grid h-[calc(100dvh-var(--spacing)*52)] min-h-[460px] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 lg:grid-cols-[340px_1fr]">
      <section className={`min-h-0 flex-col border-r border-slate-200 ${selected ? 'hidden lg:flex' : 'flex'}`}>
        <div className="space-y-3 p-3">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats or start a new one" aria-label="Search chats or people" className={`${inputCls} !pl-9`} />
          </label>
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All', count: list.length },
              { id: 'unread', label: 'Unread', count: list.filter((c) => c.unread).length },
              { id: 'customer', label: 'Customers', count: list.filter((c) => c.customer.role === 'customer').length },
              { id: 'delivery', label: 'Delivery', count: list.filter((c) => c.customer.role === 'delivery').length },
              { id: 'vendor', label: 'Vendors', count: list.filter((c) => c.customer.role === 'vendor').length },
            ]}
          />
          {!chats && <FormError>{error}</FormError>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {shown.length > 0 && <p className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Conversations</p>}
          {shown.map(({ customer: c, last, unread }) => (
            <button key={c.id} onClick={() => open(c)} className={row(c)}>
              <Avatar name={nameOf(c)} seed={c.id} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={`truncate text-slate-900 ${unread ? 'font-bold' : 'font-semibold'}`}>{nameOf(c)}</span> <RoleTag role={c.role} />
                  </span>
                  <span className={`shrink-0 text-xs ${unread ? 'font-bold text-green-700' : 'text-slate-500'}`}>{day(last.createdAt) === 'Today' ? time(last.createdAt) : day(last.createdAt)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className={`truncate text-sm ${unread ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>
                    {last.from === 'admin' && 'You: '}
                    {last.text || '📷 Photo'}
                  </span>
                  {unread > 0 && <span className="shrink-0 rounded-full bg-green-600 px-2 text-xs font-bold leading-5 text-white">{unread}</span>}
                </span>
              </span>
            </button>
          ))}
          {fresh.length > 0 && <p className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Start a new chat</p>}
          {fresh.map((c) => (
            <button key={c.id} onClick={() => open(c)} className={row(c)}>
              <Avatar name={nameOf(c)} seed={c.id} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <span className="truncate">{nameOf(c)}</span> <RoleTag role={c.role} />
                </span>
                <span className="block truncate text-sm text-slate-500">{c.phone && phoneFmt(c.phone)}</span>
              </span>
            </button>
          ))}
          {chats && !shown.length && !fresh.length && <p className="px-6 py-10 text-center text-slate-500">{q ? 'No chats or people found.' : filter === 'unread' ? 'All caught up: no unread chats.' : 'No chats here yet. Search for a customer, delivery partner or vendor to start one.'}</p>}
        </div>
      </section>
      <section className={`min-h-0 min-w-0 flex-col ${selected ? 'flex' : 'hidden lg:flex'}`}>
        {selected ? (
          <Conversation key={selected.id} customer={selected} onBack={() => setSelected(null)} onActivity={activity} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#faf5f0] text-slate-500">
            <MessageCircle className="h-10 w-10" />
            <p>Select a chat to read it.</p>
          </div>
        )}
      </section>
    </div>
  );
}

// Email and Call open the computer's own mail or phone app.
function EmailTab() {
  const { customers } = useData();
  const [form, setForm] = useState({ to: '', subject: '', message: '' });
  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const ready = /^\S+@\S+\.\S+$/.test(form.to.trim()) && form.message.trim();
  const href = `mailto:${encodeURIComponent(form.to.trim())}?subject=${encodeURIComponent(form.subject)}&body=${encodeURIComponent(form.message)}`;
  return (
    <div className={`${panel} max-w-2xl space-y-4`}>
      <p className="text-slate-600">The email opens in your mail app, where you check it and press send.</p>
      <input className={inputCls} type="email" list="customer-emails" value={form.to} placeholder="Customer's email" aria-label="To" onChange={(e) => set({ to: e.target.value })} />
      <datalist id="customer-emails">
        {customers
          .filter((c) => c.email)
          .map((c) => (
            <option key={c.id} value={c.email}>
              {c.name}
            </option>
          ))}
      </datalist>
      <input className={inputCls} value={form.subject} placeholder="Subject" aria-label="Subject" onChange={(e) => set({ subject: e.target.value })} />
      <textarea className={inputCls} rows={6} value={form.message} placeholder="Message" aria-label="Message" onChange={(e) => set({ message: e.target.value })} />
      <a href={ready ? href : undefined} aria-disabled={!ready} className={`${primaryBtn} ${ready ? '' : 'pointer-events-none opacity-50'}`}>
        <Mail className="h-4 w-4" /> Open in mail app
      </a>
    </div>
  );
}

function CallTab() {
  const { customers } = useData();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = customers.filter((c) => c.phone && (!q || matches(c, q))).slice(0, 50);
  return (
    <div className={`${panel} max-w-2xl`}>
      <input type="search" className={inputCls} value={query} placeholder="Search by name or mobile number" aria-label="Search customers" onChange={(e) => setQuery(e.target.value)} />
      <ul className="mt-3 divide-y divide-slate-100">
        {rows.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={nameOf(c)} seed={c.id} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-slate-900">{nameOf(c)}</span>
              <span className="block text-sm text-slate-500">{phoneFmt(c.phone)}</span>
            </span>
            <a href={`tel:+91${c.phone}`} className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700">
              <Phone className="h-4 w-4" /> Call
            </a>
          </li>
        ))}
        {!rows.length && <li className="py-8 text-center text-slate-500">No customers found.</li>}
      </ul>
    </div>
  );
}

export default function Support() {
  const [tab, setTab] = useState('chat');
  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="tablist">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold ring-1 ${tab === id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      {tab === 'chat' ? <ChatTab /> : tab === 'email' ? <EmailTab /> : <CallTab />}
    </div>
  );
}
