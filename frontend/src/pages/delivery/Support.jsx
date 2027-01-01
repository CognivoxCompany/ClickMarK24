import { useCallback, useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import ChatThread from '../../components/ChatThread';
import { BackButton, TopBar } from '../../components/delivery/kit';
import { useInbox } from '../../components/delivery/inbox';
import { useDeliveryRequest } from '../../components/delivery/useDeliveryApi';
import { apiFetch } from '../../lib/api';

const PATH = '/api/delivery/support';
const QUICK = ["Customer isn't answering the call.", "I can't find the address.", 'The order is not ready yet.', 'The customer refused the order.', 'I need help with my bike.'];

// Chat with the admin (Admin → Support Chat).
export default function DeliverySupport() {
  const request = useDeliveryRequest();
  const { refresh } = useInbox();
  const [phone, setPhone] = useState('');
  useEffect(() => {
    apiFetch('/api/customer/store')
      .then((s) => setPhone(s.phone))
      .catch(() => {});
  }, []);
  const load = useCallback(() => request(PATH), [request]);
  const markRead = useCallback(() => request(`${PATH}/read`, { method: 'POST' }), [request]);
  const send = ({ text, file }) => {
    if (!file) return request(PATH, { method: 'POST', body: { text } });
    const body = new FormData();
    if (text) body.append('text', text);
    body.append('image', file);
    return request(PATH, { method: 'POST', body });
  };

  return (
    <div className="flex h-[calc(100dvh-6rem)] flex-col md:h-[calc(100dvh-7rem)]">
      <TopBar
        left={<BackButton />}
        right={
          phone && (
            <a href={`tel:${phone}`} aria-label="Call the store" className="rounded-full p-2 hover:bg-white/10">
              <Phone className="h-6 w-6" />
            </a>
          )
        }
      >
        <h1 className="relative z-10 mt-3 text-2xl font-bold">Support</h1>
      </TopBar>
      <div className="relative z-10 -mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-3xl bg-white">
        <ChatThread me="customer" load={load} markRead={markRead} send={send} onActivity={refresh} quick={QUICK} empty="Write to the store about an order, your earnings or anything else." />
      </div>
    </div>
  );
}
