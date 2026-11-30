import axios from 'axios';

/**
 * Single axios instance for the whole app.
 * baseURL is empty by default so requests hit /api on the same origin and are
 * proxied by Vite (dev) or Nginx (prod). Set VITE_API_BASE_URL to point at a
 * completely different API host.
 */
export const TOKEN_KEY = 'medislot.token';
export const USER_KEY = 'medislot.user';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  // No global Content-Type: axios sets application/json for plain objects and
  // multipart/form-data (with the correct boundary) for FormData uploads.
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // An expired/invalid token must not leave the UI in a half-logged-in state.
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.dispatchEvent(new Event('medislot:unauthorized'));
    }
    return Promise.reject(error);
  },
);

/** Human-readable message from any API/network failure. */
export const getErrorMessage = (error) => {
  if (error?.response?.data?.message) {
    const details = error.response.data.errors;
    if (Array.isArray(details) && details.length > 0) {
      return `${error.response.data.message}: ${details.map((d) => d.message).join(', ')}`;
    }
    return error.response.data.message;
  }
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the API running?';
  return error?.message || 'Something went wrong';
};

export default api;
