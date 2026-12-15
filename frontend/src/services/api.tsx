import axios from "axios";

export const TOKEN_KEY = import.meta.env.TOKEN_KEY ?? "boardly-key";

export const api = axios.create({
  baseURL: import.meta.env.BACKEND_URL,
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
    const isAuthCall =
      err.config.url.startWith(import.meta.env.LOGIN_ROUTE) ||
      err.config.url.startWith(import.meta.env.REGISTER_ROUTE);

    if (err.response.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = import.meta.env.LOGIN ?? "/login";
    }

    return Promise.reject(err);
  },
);
