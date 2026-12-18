import { api, LOGIN_ROUTE, REGISTER_ROUTE, TOKEN_KEY } from "./api";

type LoginPayload = { email: string; password: string };
type RegisterPayload = { username: string; email: string; password: string };

type AuthRespose = {
  token: string;
};

function extractToken(data: AuthRespose): string | undefined {
  return data?.token;
}

function saveToken(data: AuthRespose) {
  const token = extractToken(data);
  if (token) localStorage.setItem(TOKEN_KEY, token);
}

export const authService = {
  async login(payload: LoginPayload) {
    const { data } = await api.post(LOGIN_ROUTE, payload);
    saveToken(data);
    return data;
  },

  async register(payload: RegisterPayload) {
    const { data } = await api.post(REGISTER_ROUTE, payload);

    return data;
  },

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    window.location.href = import.meta.env.VITE_LOGIN ?? "/login";
  },

  isAuthenticated() {
    return !!localStorage.getItem(TOKEN_KEY);
  },
};
