import axios from 'axios';
import { refreshAccessToken } from '../tokenRefresh.js';

/**
 * The Lesson Notes Portal's API client.
 *
 * Same job as `services/teacher/apiClient.js`, kept as its own instance for the
 * same reason the teacher portal has one: the lesson-plan surface has its own
 * unwrapping contract and its own interceptor chain, and a second axios
 * instance is cheaper than the shared one carrying three subtly different
 * error shapes.
 *
 * **`VITE_API_BASE_URL`, not a relative `/api`.** The portal is a school-side
 * surface served as a static build, and nothing proxies `/api` on the deployed
 * origin — a relative base would send every lesson-plan call to the marketing
 * site and 404. This is the same variable, and the same fallback, that
 * `services/teacher/apiClient.js` uses.
 *
 * Authenticated by JWT: the token `AuthContext` stores under `auth_token` is
 * attached to every request. `sessionStorage` is read as well because a
 * short-lived session deliberately kept out of `localStorage` — a shared staff
 * room handset — must not silently drop the header.
 *
 * Response shape from every lesson-plan endpoint:
 *   { success: true, message: string, data: T, meta?: {...} }
 *
 * The interceptor below unwraps that envelope to `response.data`, so a service
 * function's return value is the envelope and callers read `.data`. On error
 * axios throws; the body is folded into a plain Error carrying `.status` and
 * `.code`, so `catch (err) { if (err.status === 403) … }` works at every call
 * site without each one re-deriving it.
 *
 * ## The 401 branch
 *
 * The access token lasts fifteen minutes (`JWT_EXPIRE`). On a 401 the client
 * refreshes and replays the same request the user asked for; the replay is the
 * same payload, already serialised, so it goes out again exactly as it was.
 * `services/tokenRefresh.js` owns the refresh itself, including the part that
 * matters most here — the refresh token rotates, so concurrent 401s share one
 * refresh rather than racing each other into a revoked session. `_retry` is the
 * loop guard: a refresh that fails leaves the request unauthorized, and a
 * second attempt would refresh again. One attempt, then the error is the error.
 */
const apiClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || 'https://sukuupay-backend.onrender.com/api',
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

// Attach the JWT on every request.
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Unwrap the server's response envelope, and renew the session when it expires.
apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    /*
     * A 401 here is nearly always an expired access token, and the answer is
     * not to tell the user to log in again — it is to mint a new token and do
     * the work they asked for.
     */
    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const accessToken = await refreshAccessToken();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        /*
         * `refreshAccessToken` has already ended the session when the server
         * refused the refresh token, and left it alone when the network
         * failed. Either way the refresh error is the more honest one to show
         * than "Access token expired".
         */
        throw refreshError;
      }
    }

    const payload = error.response?.data;
    const err = new Error(payload?.message || error.message || 'Something went wrong');
    err.status = status;
    err.code = payload?.code;
    err.meta = payload?.meta;
    throw err;
  }
);

export default apiClient;