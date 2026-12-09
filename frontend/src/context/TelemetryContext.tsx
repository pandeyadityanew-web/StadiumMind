"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { WS_BASE_URL } from "@/lib/config";
import { useAuth } from "@/context/AuthContext";
import { TelemetryState, ToastNotification } from "@/types/stadium";

export type WsConnectionStatus = "disconnected" | "connecting" | "connected" | "reconnecting";

interface TelemetryContextValue {
  telemetry: TelemetryState | null;
  connectionStatus: WsConnectionStatus;
  telemetryError: string | null;
  toasts: ToastNotification[];
  addToast: (title: string, message: string, type?: ToastNotification["type"]) => void;
  dismissToast: (id: number) => void;
  refreshTelemetry: () => Promise<void>;
}

const TelemetryContext = createContext<TelemetryContextValue | undefined>(undefined);

export function TelemetryProvider({ children }: { children: React.ReactNode }) {
  const { token, settings } = useAuth();
  const [telemetry, setTelemetry] = useState<TelemetryState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<WsConnectionStatus>("disconnected");
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const retryCountRef = useRef<number>(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (title: string, message: string, type: ToastNotification["type"] = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-4), { id, title, message, type }]);

      if (settings.screen_reader && typeof window !== "undefined" && "speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(`${title}. ${message}`);
        window.speechSynthesis.speak(utterance);
      }

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    [settings.screen_reader]
  );

  const refreshTelemetry = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<TelemetryState>("/api/v1/telemetry", { token });
      setTelemetry(data);
      setTelemetryError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch telemetry";
      setTelemetryError(msg);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setTelemetry(null);
      setConnectionStatus("disconnected");
      return;
    }

    let isDisposed = false;

    const cleanupSocket = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        wsRef.current.onclose = null;
        if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
          wsRef.current.close(1000, "Client cleanup");
        }
        wsRef.current = null;
      }
    };

    const connectWebSocket = () => {
      if (isDisposed) return;
      cleanupSocket();

      setConnectionStatus(retryCountRef.current > 0 ? "reconnecting" : "connecting");
      const url = `${WS_BASE_URL}/ws/telemetry?token=${encodeURIComponent(token)}`;
      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        if (isDisposed) return;
        retryCountRef.current = 0;
        setConnectionStatus("connected");
        setTelemetryError(null);
        heartbeatTimerRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send("ping");
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        if (isDisposed) return;
        try {
          const parsed = JSON.parse(event.data);
          if (parsed && parsed.type === "pong") return;
          setTelemetry(parsed as TelemetryState);
          setTelemetryError(null);
        } catch {
          // Ignore malformed non-JSON frame
        }
      };

      socket.onerror = () => {
        if (isDisposed) return;
        setTelemetryError("WebSocket telemetry stream encountered a connection error.");
      };

      socket.onclose = (event) => {
        if (isDisposed) return;
        if (heartbeatTimerRef.current) {
          clearInterval(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
        // Policy violation (e.g., invalid/expired token) - do not spin reconnect loop
        if (event.code === 1008) {
          setConnectionStatus("disconnected");
          setTelemetryError("Telemetry stream closed: authentication token rejected.");
          return;
        }
        setConnectionStatus("reconnecting");
        const delayMs = Math.min(15000, 1000 * Math.pow(2, retryCountRef.current));
        retryCountRef.current += 1;
        reconnectTimerRef.current = setTimeout(connectWebSocket, delayMs);
      };
    };

    // Fetch initial snapshot over REST immediately, then maintain live WS stream
    refreshTelemetry();
    connectWebSocket();

    return () => {
      isDisposed = true;
      cleanupSocket();
    };
  }, [token, refreshTelemetry]);

  return (
    <TelemetryContext.Provider
      value={{
        telemetry,
        connectionStatus,
        telemetryError,
        toasts,
        addToast,
        dismissToast,
        refreshTelemetry,
      }}
    >
      {children}
    </TelemetryContext.Provider>
  );
}

export function useTelemetry(): TelemetryContextValue {
  const ctx = useContext(TelemetryContext);
  if (!ctx) {
    throw new Error("useTelemetry must be used within a TelemetryProvider");
  }
  return ctx;
}
