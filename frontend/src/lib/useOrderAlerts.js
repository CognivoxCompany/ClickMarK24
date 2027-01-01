import { useEffect, useRef, useState } from 'react';

const KEY = 'cm24-order-voice';
export const say = (text) => {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-IN';
  window.speechSynthesis.speak(u);
};

// Says it aloud when a new order or cancel request arrives while the panel is open. Returns [on, setOn].
export const useOrderAlerts = (orders, ready) => {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== 'off');
  const known = useRef(null); // ids seen so far; null until the first list is loaded

  useEffect(() => {
    if (!ready) return;
    const now = {
      placed: new Set(orders.filter((o) => o.status === 'Placed').map((o) => o.id)),
      asked: new Set(orders.filter((o) => o.cancelRequest?.status === 'pending').map((o) => o.id)),
    };
    const before = known.current;
    known.current = now;
    if (!before || !on) return;
    const fresh = (k) => [...now[k]].some((id) => !before[k].has(id));
    if (fresh('placed')) say('New order received');
    if (fresh('asked')) say('New cancel request received');
  }, [orders, ready, on]);

  const change = (value) => {
    localStorage.setItem(KEY, value ? 'on' : 'off');
    setOn(value);
    if (value) say('Voice alerts are on');
  };
  return [on, change];
};
