/**
 * Centralized frontend environment & endpoint configuration.
 * Supports HTTPS APIs and WSS WebSockets in production without hardcoded production URLs.
 */

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

function deriveWsUrl(httpUrl: string): string {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return process.env.NEXT_PUBLIC_WS_URL.replace(/\/+$/, "");
  }
  if (httpUrl.startsWith("https://")) {
    return httpUrl.replace(/^https:\/\//, "wss://");
  }
  if (httpUrl.startsWith("http://")) {
    return httpUrl.replace(/^http:\/\//, "ws://");
  }
  return `ws://${httpUrl}`;
}

export const API_BASE_URL = rawApiUrl;
export const WS_BASE_URL = deriveWsUrl(rawApiUrl);
export const DEMO_MODE_HINT = (process.env.NEXT_PUBLIC_DEMO_MODE || "false").toLowerCase() === "true";
