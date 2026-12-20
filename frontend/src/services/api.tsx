import axios from "axios";

export const TOKEN_KEY = import.meta.env.VITE_TOKEN_KEY ?? "boardly-key";
export const LOGIN_ROUTE = import.meta.env.VITE_LOGIN_ROUTE ?? "/api/auth/login";
export const REGISTER_ROUTE =
  import.meta.env.VITE_REGISTER_ROUTE ?? "/api/auth/register";
const LOGIN_PAGE = import.meta.env.VITE_LOGIN ?? "/login";

export const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
  // Fail clearly when the backend is unavailable instead of leaving pages in
  // their loading state indefinitely (Axios has no timeout by default).
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url ?? "";
    const isAuthCall =
      url.startsWith(LOGIN_ROUTE) || url.startsWith(REGISTER_ROUTE);

    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = LOGIN_PAGE;
    }

    return Promise.reject(err);
  },
);
