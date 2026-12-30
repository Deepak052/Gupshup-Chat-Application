import axios from "axios";
import { Api_url } from "./constant";

const api = axios.create({
  baseURL: `${Api_url}`,
  withCredentials: true,
});

// Automatically attach Bearer token on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally (clear stale auth state)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || "";
      const isAuthEndpoint =
        requestUrl.includes("/login") ||
        requestUrl.includes("/signup") ||
        requestUrl.includes("/verify_otp") ||
        requestUrl.includes("/signup-verify");

      if (!isAuthEndpoint) {
        window.dispatchEvent(new Event("auth-expired"));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
