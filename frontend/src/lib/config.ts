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
export const DEMO_MODE_HINT = (process.env.NEXT_PUBLIC_DEMO_MODE || "true").toLowerCase() === "true";

/**
 * Public read-only demo viewer credentials (only active when backend DEMO_MODE=true).
 * Never expose administrator or operator credentials in client code.
 */
export const DEMO_VIEWER_CREDENTIALS = {
  email: "viewer@stadiummind.demo",
  password: "StadiumView2026!",
  role: "viewer" as const,
};

export function isLocalhostUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url);
}

export function getApiConfigurationError(): string | null {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname;
  const runningInHostedEnv = host !== "localhost" && host !== "127.0.0.1";
  if (runningInHostedEnv && isLocalhostUrl(API_BASE_URL)) {
    return `NEXT_PUBLIC_API_URL is not configured for production (currently '${API_BASE_URL}'). Deploy the FastAPI backend and set NEXT_PUBLIC_API_URL in your frontend environment.`;
  }
  return null;
}
