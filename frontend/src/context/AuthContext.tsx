"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { UserRole, UserSession, UserSettings } from "@/types/stadium";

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
  demo_mode_enabled: boolean;
  mode: string;
  gemini_configured: boolean;
}

interface AuthContextValue {
  user: UserSession | null;
  token: string | null;
  loading: boolean;
  demoModeAvailable: boolean;
  backendMode: string;
  settings: UserSettings;
  login: (username: string, password: string) => Promise<void>;
  startDemoSession: (role: UserRole) => Promise<void>;
  logout: () => void;
  updateSettings: (next: UserSettings) => Promise<UserSettings>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [demoModeAvailable, setDemoModeAvailable] = useState<boolean>(false);
  const [backendMode, setBackendMode] = useState<string>("unknown");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);

  const loadUserSettings = useCallback(async (authToken: string) => {
    try {
      const saved = await apiFetch<UserSettings>("/api/v1/settings", { token: authToken });
      setSettings(saved);
    } catch {
      // Fall back to defaults if settings endpoint unavailable
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const health = await apiFetch<HealthInfo>("/api/v1/health", { token: null });
        if (active) {
          setDemoModeAvailable(Boolean(health.demo_mode_enabled));
          setBackendMode(health.mode || "production");
        }
      } catch {
        if (active) {
          setDemoModeAvailable(false);
          setBackendMode("unreachable");
        }
      }

      const existing = getStoredToken();
      if (existing) {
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
    };
  }, [loadUserSettings]);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await apiFetch<{ access_token: string; user: UserSession }>("/api/v1/auth/login", {
        method: "POST",
        token: null,
        body: JSON.stringify({ username, password }),
      });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      await loadUserSettings(res.access_token);
    },
    [loadUserSettings]
  );

  const startDemoSession = useCallback(
    async (role: UserRole) => {
      const res = await apiFetch<{ access_token: string; user: UserSession }>("/api/v1/auth/demo-session", {
        method: "POST",
        token: null,
        body: JSON.stringify({ role }),
      });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      await loadUserSettings(res.access_token);
    },
    [loadUserSettings]
  );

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
        demoModeAvailable,
        backendMode,
        settings,
        login,
        startDemoSession,
        logout,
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
