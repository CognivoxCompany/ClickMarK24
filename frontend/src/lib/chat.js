import { useEffect, useRef } from 'react';

const POLL_MS = 4000; // new messages and "seen" ticks

export const chatTime = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const chatDay = (iso) => {
  const d = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

// Runs now and every POLL_MS while the page is visible.
export const useChatPolling = (fn) => {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  }, [fn]);
  useEffect(() => {
    const t = setInterval(() => !document.hidden && ref.current(), POLL_MS);
    return () => clearInterval(t);
  }, []);
};
