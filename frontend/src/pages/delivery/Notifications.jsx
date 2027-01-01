import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, Megaphone, ShoppingBag } from 'lucide-react';
import { BackButton, LoadError, Loading, Sheet, TopBar, formatStamp } from '../../components/delivery/kit';
import { useInbox } from '../../components/delivery/inbox';
import { useApiData, useDeliveryRequest } from '../../components/delivery/useDeliveryApi';

// New, changed and cancelled orders, and what the admin sends from Admin → Notifications.
export default function DeliveryNotifications() {
  const request = useDeliveryRequest();
  const { refresh } = useInbox();
  const list = useApiData('/api/delivery/notifications');
  const loaded = Boolean(list.data);

  useEffect(() => {
    if (!loaded) return;
    request('/api/delivery/notifications/read', { method: 'POST' })
      .then(refresh)
      .catch(() => {});
  }, [loaded, request, refresh]);

  return (
    <>
      <TopBar left={<BackButton />}>
        <h1 className="relative z-10 mt-3 text-2xl font-bold">Notifications</h1>
      </TopBar>
      <Sheet>
        {list.error && !list.data ? (
          <LoadError error={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading text="Loading notifications…" />
        ) : list.data.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
            <Bell className="h-10 w-10 text-slate-300" />
            <p className="mt-2 font-semibold text-slate-800">Nothing yet</p>
            <p className="mt-1 text-sm text-slate-500">New orders and news from the store show here.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {list.data.map((n) => (
              <li key={n.id}>
                <Notice n={n} />
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

function Notice({ n }) {
  const Icon = n.type === 'order' ? ShoppingBag : Megaphone;
  const opens = Boolean(n.orderId);
  const body = (
    <>
      <span className="h-fit rounded-xl bg-accent-400/15 p-2">
        <Icon className="h-5 w-5 text-accent-600" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2 font-bold text-brand-900">
          <span className="min-w-0 break-words">{n.title}</span>
          {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose-600" aria-label="New" />}
        </span>
        <span className="block whitespace-pre-line break-words text-sm text-slate-700">{n.message}</span>
        <span className="mt-1 block text-xs text-slate-500">{formatStamp(n.createdAt)}</span>
      </span>
      {opens && <ChevronRight className="h-5 w-5 shrink-0 self-center text-slate-400" />}
    </>
  );
  const cls = `flex gap-3 rounded-2xl p-3 shadow-sm ring-1 ${n.read ? 'bg-white ring-slate-200' : 'bg-brand-50 ring-accent-400/50'}`;
  return opens ? (
    <Link to={`/delivery/orders/${n.orderId}`} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
