import axios from 'axios';
// All pages share this Axios instance. The default /api path uses Vite's local proxy
// and the same-origin reverse proxy in production. Never put secrets in VITE variables.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Allow the browser to send the HttpOnly session cookie; JavaScript does not read it.
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});
/** Prefer the API's actionable error text, falling back to transport or generic errors. */
export function messageOf(err) {
  return err.response?.data?.error || err.message || 'Something went wrong';
}

// Expired sessions must remove cached client data as well as hide protected routes.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A rejected login should stay on the form with its error; other 401s revoke
    // the displayed session through AuthProvider and clear cached company data.
    if (error.response?.status === 401 && error.config?.url !== '/auth/login') {
      window.dispatchEvent(new Event('portal:session-expired'));
    }
    return Promise.reject(error);
  },
);
