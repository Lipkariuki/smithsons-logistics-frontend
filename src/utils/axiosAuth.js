import axios from "axios";

const axiosAuth = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL, withCredentials: true });
let accessToken = null;
let trusted = false;
let refreshPromise = null;
let redirecting = false;
export function acceptLogin(data) {
  if (typeof data?.access_token !== "string" || !data.access_token) throw new Error("Invalid session response");
  if (data.trusted_session) {
    localStorage.removeItem("token");
    accessToken = data.access_token;
    trusted = true;
  } else {
    accessToken = null;
    trusted = false;
    localStorage.setItem("token", data.access_token);
  }
}
export function hasTrustedSession() { return trusted; }
export async function restoreSession() {
  if (!refreshPromise) {
    refreshPromise = axiosAuth.post("/auth/session").then(({ data }) => {
      acceptLogin(data);
      return data;
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}
export function clearAuthentication() {
  accessToken = null;
  trusted = false;
  localStorage.removeItem("token");
  localStorage.removeItem("lastActivityAt");
}
export async function logout() {
  // Do not claim logout succeeded while the server still trusts this browser.
  await axiosAuth.post("/auth/logout");
  accessToken = null;
  trusted = false;
  localStorage.removeItem("token");
  localStorage.removeItem("lastActivityAt");
  window.location.assign("/login");
}
axiosAuth.interceptors.request.use(config => {
  config.headers["X-Smithsons-Client"] = "web";
  const token = accessToken || localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
axiosAuth.interceptors.response.use(response => response, async error => {
  const path = (error.config?.url || "").split("?")[0];
  const authCall = /(?:^|\/)login$/.test(path) || path.startsWith("/auth/");
  if (error.response?.status === 403 && /sign in again before|Verify your login code/.test(error.response?.data?.detail || "")) {
    if (window.confirm("Please sign in again before changing account security. Open sign in now?")) window.location.assign("/login?reauthenticate=true");
  }
  if (error.response?.status === 401 && !authCall) {
    if (!error.config?._sessionRetried) {
      try {
        const data = await restoreSession();
        error.config._sessionRetried = true;
        error.config.headers.Authorization = `Bearer ${data.access_token}`;
        return axiosAuth(error.config);
      } catch (refreshError) {
        // Network/5xx errors are not proof that the session is invalid.
        if (refreshError.response?.status !== 401) return Promise.reject(refreshError);
      }
    }
    accessToken = null;
    trusted = false;
    localStorage.removeItem("token");
    if (window.location.pathname !== "/login" && !redirecting) {
      redirecting = true;
      window.location.replace("/login");
    }
  }
  return Promise.reject(error);
});
export default axiosAuth;
