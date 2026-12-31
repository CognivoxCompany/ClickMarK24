import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, ImagePlus, Mail, MessageCircle, Phone, Search, Send, X } from 'lucide-react';
import { Avatar } from '../../components/admin/kit';
import { FilterPills, FormError, inputCls, panel, primaryBtn } from '../../components/admin/promo';
import { useData } from '../../context/DataContext';
import { reasonOf } from '../../lib/useAdminList';
import { useAdminApi } from '../../lib/useAdminApi';
import { phoneFmt } from '../../lib/format';

const POLL_MS = 4000; // new messages and "seen" ticks
const QUICK = ['Hi! How can we help you?', "We're checking this for you.", 'Your order is on the way.', 'Sorry for the delay.', 'Your refund has been started.', 'Thanks for reaching out!'];
const TABS = [
  ['chat', 'App chat', MessageCircle],
  ['email', 'Email', Mail],
  ['call', 'Call', Phone],
];

const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const day = (iso) => {
  const d = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const nameOf = (c) => c.name || (c.phone ? phoneFmt(c.phone) : 'Customer');
const matches = (c, q) => [c.name, c.phone, c.email].some((x) => x?.toLowerCase().includes(q));

// Runs now and every POLL_MS while the page is visible.
const usePolling = (fn) => {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  }, [fn]);
  useEffect(() => {
    const t = setInterval(() => !document.hidden && ref.current(), POLL_MS);
    return () => clearInterval(t);
  }, []);
};

function Conversation({ customer, onBack, onActivity }) {
  const { call, upload } = useAdminApi();
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [picture, setPicture] = useState(null); // { file, url }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const box = useRef(null);
  const count = messages?.length;

  const load = useCallback(async () => {
    try {
      const list = await call(`/api/admin/support/${customer.id}`);
      setMessages(list);
      if (list.some((m) => m.from === 'customer' && !m.read)) {
        await call(`/api/admin/support/${customer.id}/read`, { method: 'POST' });
        onActivity();
      }
    } catch (e) {
      setMessages((m) => {
        if (!m) setError(reasonOf(e));
        return m;
      });
    }
  }, [call, customer.id, onActivity]);
  usePolling(load);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [count]);
  useEffect(() => () => picture && URL.revokeObjectURL(picture.url), [picture]);

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (busy || (!body && !picture)) return;
    setBusy(true);
    setError('');
    try {
      const path = `/api/admin/support/${customer.id}`;
      const m = picture ? await upload(path, 'image', picture.file, body ? { text: body } : {}) : await call(path, { method: 'POST', body: { text: body } });
      setMessages((list) => [...(list || []).filter((x) => x.id !== m.id), m]);
      setText('');
      setPicture(null);
      onActivity();
    } catch (err) {
      setError(reasonOf(err));
    }
    setBusy(false);
  };

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-3 sm:px-4">
        <button onClick={onBack} aria-label="Back to chats" className="rounded-full p-2 text-slate-700 hover:bg-slate-100">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar name={nameOf(customer)} seed={customer.id} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-slate-900">{nameOf(customer)}</p>
          <p className="truncate text-sm text-slate-500">{[customer.phone && phoneFmt(customer.phone), customer.email].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto bg-[#faf5f0] p-4" aria-live="polite">
        {messages?.length === 0 && <p className="flex h-full items-center justify-center text-center text-slate-500">No messages yet. Send one to start a conversation with {nameOf(customer)}.</p>}
        {!messages && !error && <p className="text-center text-slate-500">Loading…</p>}
        {messages?.map((m, i) => {
          const mine = m.from === 'admin';
          const newDay = !i || day(messages[i - 1].createdAt) !== day(m.createdAt);
          return (
            <div key={m.id}>
              {newDay && <p className="mx-auto my-3 w-fit rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">{day(m.createdAt)}</p>}
              <div className={`mt-1.5 flex ${mine ? 'justify-end' : ''}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[70%] ${mine ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-white text-slate-900'}`}>
                  {m.image && (
                    <a href={m.image} target="_blank" rel="noreferrer">
                      <img src={m.image} alt="Attachment" className="my-1 max-h-64 rounded-xl object-contain" />
                    </a>
                  )}
                  {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                  <p className={`mt-0.5 flex items-center justify-end gap-1 text-xs ${mine ? 'text-white/75' : 'text-slate-500'}`}>
                    {time(m.createdAt)}
                    {mine && (m.read ? <CheckCheck className="h-4 w-4 text-sky-300" aria-label="Seen" /> : <Check className="h-4 w-4" aria-label="Sent" />)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} className="border-t border-slate-200 p-3">
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => setText(q)} className="shrink-0 rounded-full bg-[#fdf0e1] px-3 py-1.5 text-sm font-medium text-[#7a2e14] hover:bg-[#fbe5cc]">
              {q}
            </button>
          ))}
        </div>
        <FormError>{error}</FormError>
        {picture && (
          <div className="relative my-2 w-fit">
            <img src={picture.url} alt="To send" className="h-20 rounded-xl object-cover" />
            <button type="button" onClick={() => setPicture(null)} aria-label="Remove picture" className="absolute -right-2 -top-2 rounded-full bg-slate-900 p-1 text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <button type="button" onClick={() => file.current.click()} aria-label="Attach a picture" className="rounded-xl p-3 text-slate-600 hover:bg-slate-100">
            <ImagePlus className="h-5 w-5" />
          </button>
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files[0];
              if (f) setPicture({ file: f, url: URL.createObjectURL(f) });
              e.target.value = '';
            }}
          />
          <textarea
            rows={1}
            value={text}
            maxLength={2000}
            placeholder="Type a message"
            aria-label="Message"
            className={`${inputCls} max-h-32 min-h-11 resize-none`}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
            }}
          />
          <button disabled={busy || (!text.trim() && !picture)} aria-label="Send" className="rounded-xl bg-brand-600 p-3 text-white hover:bg-brand-700 disabled:opacity-50">
            <Send className="h-5 w-5" />
          </button>
        </div>
      </form>
    </>
  );
}

function ChatTab() {
  const { customers, refreshUnreadChats } = useData();
  const { call } = useAdminApi();
  const [chats, setChats] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);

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
  const activity = useCallback(() => {
    load();
    refreshUnreadChats();
  }, [load, refreshUnreadChats]);

  const list = chats || [];
  const q = query.trim().toLowerCase();
  const shown = list.filter((c) => (filter === 'all' || c.unread) && (!q || matches(c.customer, q)));
  const fresh = useMemo(() => {
    if (!q) return [];
    const known = new Set((chats || []).map((c) => c.customer.id));
    return customers.filter((c) => c.active && !known.has(c.id) && matches(c, q)).slice(0, 20);
  }, [q, chats, customers]);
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
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats or start a new one" aria-label="Search chats or customers" className={`${inputCls} !pl-9`} />
          </label>
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All', count: list.length },
              { id: 'unread', label: 'Unread', count: list.filter((c) => c.unread).length },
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
                  <span className={`truncate text-slate-900 ${unread ? 'font-bold' : 'font-semibold'}`}>{nameOf(c)}</span>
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
                <span className="block truncate font-semibold text-slate-900">{nameOf(c)}</span>
                <span className="block truncate text-sm text-slate-500">{c.phone && phoneFmt(c.phone)}</span>
              </span>
            </button>
          ))}
          {chats && !shown.length && !fresh.length && <p className="px-6 py-10 text-center text-slate-500">{q ? 'No chats or customers found.' : filter === 'unread' ? 'All caught up: no unread chats.' : 'No chats yet. Search for a customer to start one.'}</p>}
        </div>
      </section>
      <section className={`min-h-0 min-w-0 flex-col ${selected ? 'flex' : 'hidden lg:flex'}`}>
        {selected ? (
          <Conversation key={selected.id} customer={selected} onBack={() => setSelected(null)} onActivity={activity} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#faf5f0] text-slate-500">
            <MessageCircle className="h-10 w-10" />
            <p>Select a customer to view the conversation.</p>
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
