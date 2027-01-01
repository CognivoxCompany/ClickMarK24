import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, ImagePlus, Send, X } from 'lucide-react';
import { reasonOf } from '../lib/useAdminList';
import { chatDay as day, chatTime as time, useChatPolling } from '../lib/chat';
import { FormError, inputCls } from './admin/promo';

// The messages of one support chat and the box to write in, for the admin and the delivery pages.
// me: 'admin' | 'customer' (the person who wrote to the store). load() → messages, markRead(), send({ text, file }) → message.
// onActivity: something was read or sent.
export default function ChatThread({ me, load: fetchList, markRead, send: post, onActivity, quick = [], empty }) {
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
      const list = await fetchList();
      setMessages(list);
      if (list.some((m) => m.from !== me && !m.read)) {
        await markRead();
        onActivity?.();
      }
    } catch (e) {
      setMessages((m) => {
        if (!m) setError(reasonOf(e));
        return m;
      });
    }
  }, [fetchList, markRead, me, onActivity]);
  useChatPolling(load);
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
      const m = await post({ text: body, file: picture?.file });
      setMessages((list) => [...(list || []).filter((x) => x.id !== m.id), m]);
      setText('');
      setPicture(null);
      onActivity?.();
    } catch (err) {
      setError(reasonOf(err));
    }
    setBusy(false);
  };

  return (
    <>
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto bg-[#faf5f0] p-4" aria-live="polite">
        {messages?.length === 0 && <p className="flex h-full items-center justify-center text-center text-slate-500">{empty}</p>}
        {!messages && !error && <p className="text-center text-slate-500">Loading…</p>}
        {messages?.map((m, i) => {
          const mine = m.from === me;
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
        {quick.length > 0 && <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => setText(q)} className="shrink-0 rounded-full bg-[#fdf0e1] px-3 py-1.5 text-sm font-medium text-[#7a2e14] hover:bg-[#fbe5cc]">
              {q}
            </button>
          ))}
        </div>}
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
