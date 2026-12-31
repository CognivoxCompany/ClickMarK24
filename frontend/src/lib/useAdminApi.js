import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { auth as firebaseAuth } from './firebase';
import { API_URL, ApiError, apiFetch } from './api';

// Calls the backend as the signed-in admin: the Firebase token when signed in with Firebase; in
// `npm run dev` without it, the backend's dev bypass header.
// `upload(path, field, file, fields)` sends one file, and any text fields, as multipart form data.
export const useAdminApi = () => {
  const { getAdminToken } = useAuth();
  const auth = useCallback(async () => {
    await firebaseAuth?.authStateReady(); // after a page reload Firebase needs a moment to restore the sign-in
    const token = await getAdminToken();
    const headers = !token && import.meta.env.DEV ? { 'x-dev-role': 'admin' } : undefined;
    return { token, headers };
  }, [getAdminToken]);

  const call = useCallback(async (path, options = {}) => apiFetch(path, { ...options, ...(await auth()) }), [auth]);

  const upload = useCallback(
    async (path, field, file, fields = {}) => {
      const { token, headers } = await auth();
      const body = new FormData();
      Object.entries(fields).forEach(([k, v]) => body.append(k, v));
      body.append(field, file);
      let res;
      try {
        res = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body });
      } catch {
        throw new ApiError(0, `Can't reach the Click Mart 24 server (${API_URL}).`);
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(res.status, data?.error?.message || `Upload failed (${res.status})`, data?.error?.details);
      return data;
    },
    [auth],
  );

  return { call, upload };
};
