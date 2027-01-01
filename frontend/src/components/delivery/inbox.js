import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { say } from '../../lib/useOrderAlerts';
import { useDeliveryRequest } from './useDeliveryApi';

// Unread notifications (bell) and support replies (Support tab) of the signed-in delivery person.
// Loaded every few seconds while the delivery pages are open; a new notification is also read aloud.
const POLL_MS = 15000;
const VOICE_KEY = 'cm24-rider-voice';
const NONE = { notices: 0, messages: 0, refresh: () => {} };

export const InboxContext = createContext(NONE);
export const useInbox = () => useContext(InboxContext);

export const voiceOn = () => localStorage.getItem(VOICE_KEY) !== 'off';
export const setVoice = (on) => {
  localStorage.setItem(VOICE_KEY, on ? 'on' : 'off');
  if (on) say('Voice alerts are on');
};

export const useInboxPolling = () => {
  const request = useDeliveryRequest();
  const [counts, setCounts] = useState({ notices: 0, messages: 0 });
  const latest = useRef(undefined); // id of the newest unread notification; undefined until first loaded

  const refresh = useCallback(async () => {
    try {
      const [n, m] = await Promise.all([request('/api/delivery/notifications/unread'), request('/api/delivery/support/unread')]);
      const id = n.latest?.id || null;
      if (latest.current !== undefined && id && id !== latest.current && voiceOn()) say(n.latest.title.replace('#', ''));
      latest.current = id;
      setCounts({ notices: n.unread, messages: m.unread });
    } catch {
      /* the next round tries again; a lost login is handled by useDeliveryRequest */
    }
  }, [request]);

  useEffect(() => {
    refresh();
    // Also while another app or tab is in front, so a new order is still announced.
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  return { ...counts, refresh };
};
