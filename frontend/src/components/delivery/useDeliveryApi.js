import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { deliveryFetch } from '../../lib/deliveryApi';

// Calls /api/delivery/* as the signed-in delivery person. A 401/403 (login expired, account deactivated)
// ends the delivery session and goes back to the login page.
export function useDeliveryRequest() {
  const { delivery, logout } = useAuth();
  const navigate = useNavigate();
  const latest = useRef({ delivery, logout, navigate });
  useEffect(() => {
    latest.current = { delivery, logout, navigate };
  });

  return useCallback(async (path, options) => {
    const { delivery: session, logout: endSession, navigate: go } = latest.current;
    try {
      return await deliveryFetch(session, path, options);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        endSession('delivery');
        go('/delivery/login', { replace: true });
      }
      throw err;
    }
  }, []);
}

// GET `path` and keep the result. `path` null = don't load yet. `pollMs` refreshes in the background.
// Returns { data, error, loading, reload }. `error` is the ApiError (has .status) or null.
export function useApiData(path, { pollMs } = {}) {
  const request = useDeliveryRequest();
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(path), path });
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    try {
      const data = await request(path);
      if (mine === seq.current) setState({ data, error: null, loading: false, path });
    } catch (error) {
      if (mine === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, [path, request]);

  useEffect(() => {
    load();
    if (!pollMs || !path) return undefined;
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs, path]);

  // While a new path loads, show loading instead of the previous path's error.
  const stale = state.path !== path;
  return { data: state.data, error: stale ? null : state.error, loading: stale || state.loading, reload: load };
}

// "q" typed into a search box, settled for `ms` before it is used.
export function useDebounced(value, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}
