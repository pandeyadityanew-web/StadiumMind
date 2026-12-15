"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { DEMO_VIEWER_CREDENTIALS } from "@/lib/config";
import { UserSession, UserSettings } from "@/types/stadium";

export type ApiConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

const DEFAULT_SETTINGS: UserSettings = {
  high_contrast: false,
  font_size: 16,
  screen_reader: false,
  reduced_motion: false,
  language: "en",
  wheelchair_routing: false,
  ai_model: "Operations-Pro-1.0",
};

interface HealthInfo {
  status: string;
  demo_mode_enabled: boolean;
  mode: string;
  gemini_configured: boolean;
  database?: string;
}

interface AuthContextValue {
  user: UserSession | null;
  token: string | null;
  loading: boolean;
  apiStatus: ApiConnectionStatus;
  apiError: string | null;
  demoModeAvailable: boolean;
  backendMode: string;
  settings: UserSettings;
  login: (emailOrUsername: string, password: string) => Promise<void>;
  loginAsDemoViewer: () => Promise<void>;
  logout: () => void;
  retryConnection: () => Promise<void>;
  updateSettings: (next: UserSettings) => Promise<UserSettings>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>("connecting");
  const [apiError, setApiError] = useState<string | null>(null);
  const [demoModeAvailable, setDemoModeAvailable] = useState<boolean>(false);
  const [backendMode, setBackendMode] = useState<string>("unknown");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);

  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef<number>(0);

  const loadUserSettings = useCallback(async (authToken: string) => {
    try {
      const saved = await apiFetch<UserSettings>("/api/v1/settings", { token: authToken });
      setSettings(saved);
    } catch {
      // Fall back to defaults if settings endpoint unavailable
    }
  }, []);

  const checkHealth = useCallback(async (): Promise<boolean> => {
    try {
      const health = await apiFetch<HealthInfo>("/health", { token: null, timeoutMs: 6000 });
      setDemoModeAvailable(Boolean(health.demo_mode_enabled));
      setBackendMode(health.mode || "production");
      setApiStatus("connected");
      setApiError(null);
      retryAttemptRef.current = 0;
      return true;
    } catch (err) {
      setDemoModeAvailable(false);
      setBackendMode("unreachable");
      setApiError(err instanceof Error ? err.message : "Backend API health check failed.");
      return false;
    }
  }, []);

  const scheduleHealthRetry = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
    }
    const delayMs = Math.min(30000, 5000 * Math.pow(2, retryAttemptRef.current));
    retryAttemptRef.current += 1;
    setApiStatus("reconnecting");
    retryTimerRef.current = setTimeout(async () => {
      const ok = await checkHealth();
      if (!ok) {
        if (retryAttemptRef.current >= 4) {
          setApiStatus("disconnected");
        } else {
          scheduleHealthRetry();
        }
      }
    }, delayMs);
  }, [checkHealth]);

  const retryConnection = useCallback(async () => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    retryAttemptRef.current = 0;
    setApiStatus("connecting");
    const ok = await checkHealth();
    if (!ok) {
      setApiStatus("disconnected");
    }
  }, [checkHealth]);

  useEffect(() => {
    let active = true;

    async function init() {
      const healthy = await checkHealth();
      if (!active) return;

      if (!healthy) {
        scheduleHealthRetry();
      }

      const existing = getStoredToken();
      if (existing && healthy) {
        try {
          const me = await apiFetch<UserSession>("/api/v1/auth/me", { token: existing });
          if (active) {
            setUser(me);
            setToken(existing);
            await loadUserSettings(existing);
          }
        } catch {
          setStoredToken(null);
        }
      }

      if (active) {
        setLoading(false);
      }
    }

    init();
    return () => {
      active = false;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
      }
    };
  }, [checkHealth, scheduleHealthRetry, loadUserSettings]);

  const login = useCallback(
    async (emailOrUsername: string, password: string) => {
      const res = await apiFetch<{ access_token: string; user: UserSession }>("/api/v1/auth/login", {
        method: "POST",
        token: null,
        body: JSON.stringify({ email: emailOrUsername, password }),
      });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      setApiStatus("connected");
      setApiError(null);
      await loadUserSettings(res.access_token);
    },
    [loadUserSettings]
  );

  const loginAsDemoViewer = useCallback(async () => {
    await login(DEMO_VIEWER_CREDENTIALS.email, DEMO_VIEWER_CREDENTIALS.password);
  }, [login]);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const updateSettings = useCallback(
    async (next: UserSettings): Promise<UserSettings> => {
      if (!token) {
        throw new Error("Authentication required to persist settings.");
      }
      const saved = await apiFetch<UserSettings>("/api/v1/settings", {
        method: "PUT",
        token,
        body: JSON.stringify(next),
      });
      setSettings(saved);
      return saved;
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        apiStatus,
        apiError,
        demoModeAvailable,
        backendMode,
        settings,
        login,
        loginAsDemoViewer,
        logout,
        retryConnection,
        updateSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
