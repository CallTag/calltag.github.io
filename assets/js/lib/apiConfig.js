/**
 * apiConfig.js - Konfigurasi terpusat alamat REST API CallTag
 */

export const DEFAULT_API_BASE_URL = "https://api.calltag.my.id";

export function isLocalhostApiUrl(url) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(String(url || "").trim());
}

export function getApiBaseUrl() {
  const saved =
    typeof localStorage !== "undefined" ? localStorage.getItem("calltag_api_base_url") : null;
  const raw = (saved || DEFAULT_API_BASE_URL).trim();
  return raw.replace(/\/+$/, "");
}

export function shouldProbeLiveApi(baseUrl = getApiBaseUrl()) {
  const url = String(baseUrl || "").trim();
  if (!url) return false;
  const saved =
    typeof localStorage !== "undefined" ? localStorage.getItem("calltag_api_base_url") : null;
  const host =
    typeof window !== "undefined" && window.location ? window.location.hostname : "";
  if (saved) return true;
  if (host === "localhost" || host === "127.0.0.1") return true;
  return /^https:\/\//i.test(url) && !isLocalhostApiUrl(url);
}

