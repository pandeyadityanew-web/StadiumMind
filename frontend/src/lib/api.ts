import { API_BASE_URL, getApiConfigurationError } from "./config";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const TOKEN_STORAGE_KEY = "stadiummind_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null; timeoutMs?: number } = {}
): Promise<T> {
  const { token, headers, timeoutMs = 8000, ...rest } = options;
  const authToken = token !== undefined ? token : getStoredToken();

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has("Content-Type") && rest.body) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (authToken) {
    mergedHeaders.set("Authorization", `Bearer ${authToken}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: mergedHeaders,
      signal: rest.signal || controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    const configErr = getApiConfigurationError();
    if (configErr) {
      throw new ApiError(configErr, 0, "MISCONFIGURED_API_URL");
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        `Request to ${API_BASE_URL}${path} timed out after ${timeoutMs / 1000}s.`,
        0,
        "TIMEOUT"
      );
    }
    throw new ApiError(
      `Unable to connect to backend at ${API_BASE_URL}. Verify the FastAPI server is running and CORS allows this origin.`,
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    let code: string | undefined;
    try {
      const payload = await response.json();
      if (payload?.detail) {
        detail = typeof payload.detail === "string" ? payload.detail : JSON.stringify(payload.detail);
      }
      if (payload?.code) code = payload.code;
    } catch {
      // Ignore JSON parse errors on error bodies
    }
    throw new ApiError(detail, response.status, code);
  }

  return response.json() as Promise<T>;
}
