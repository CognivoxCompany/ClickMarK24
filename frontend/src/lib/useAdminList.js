import { useCallback, useEffect, useState } from 'react';
import { useAdminApi } from './useAdminApi';

// Reason of a failed request in words; the first invalid field when the server names one.
export const reasonOf = (e) => (Array.isArray(e.details) && e.details.find((x) => x?.field && x.message)?.message) || e.message;

// One list of the admin API (/api/admin/coupons, /combos, /banners), loaded when its page opens.
// create / update / remove throw, so the page can show the reason where it belongs.
export const useAdminList = (path) => {
  const { call } = useAdminApi();
  const [items, setItems] = useState(null); // null = loading
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems(await call(path));
    } catch (e) {
      setError(reasonOf(e));
    }
  }, [call, path]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const create = async (body) => {
    const saved = await call(path, { method: 'POST', body });
    setItems((list) => [saved, ...(list || [])]);
    return saved;
  };
  const update = async (id, body, method = 'PUT') => {
    const saved = await call(`${path}/${id}`, { method, body });
    setItems((list) => list.map((x) => (x.id === id ? { ...x, ...saved } : x)));
    return saved;
  };
  const remove = async (id) => {
    await call(`${path}/${id}`, { method: 'DELETE' });
    setItems((list) => list.filter((x) => x.id !== id));
  };
  return { items, error, load, create, update, remove };
};

// YYYY-MM-DD of a date on this computer's calendar.
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayText = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
