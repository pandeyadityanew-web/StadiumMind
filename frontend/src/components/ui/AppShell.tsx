"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart2,
  Bell,
  FileText,
  Map,
  Menu,
  MessageSquare,
  Play,
  Settings,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTelemetry } from "@/context/TelemetryContext";
import { StatusBadge } from "./StatusBadge";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Command Center", icon: BarChart2 },
  { href: "/copilot", label: "Fan Copilot", icon: MessageSquare },
  { href: "/digital-twin", label: "Digital Twin", icon: Map },
  { href: "/emergency", label: "Emergency", icon: AlertTriangle },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/simulator", label: "Simulator", icon: Play },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, settings, logout } = useAuth();
  const { telemetry, connectionStatus, toasts, dismissToast } = useTelemetry();

  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});
  const [cleared, setCleared] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Derive real operational alerts from backend telemetry incidents & gate loads
  const operationalAlerts = React.useMemo(() => {
    if (cleared || !telemetry) return [];
    const items: { id: string; title: string; message: string; type: "danger" | "warning" | "info" }[] = [];
    for (const inc of telemetry.incidents || []) {
      items.push({
        id: `inc-${inc.id}`,
        title: `${inc.category.toUpperCase()} (${inc.status.replace("_", " ")})`,
        message: `${inc.location}: ${inc.description}`,
        type: inc.severity === "CRITICAL" || inc.severity === "HIGH" ? "danger" : "warning",
      });
    }
    for (const [gate, data] of Object.entries(telemetry.crowd?.gates || {})) {
      if (data.load_percentage >= 85) {
        items.push({
          id: `gate-${gate}`,
          title: `High Load: ${gate}`,
          message: `Current load ${data.load_percentage}% (~${data.wait_time_mins}m wait).`,
          type: "warning",
        });
      }
    }
    return items;
  }, [telemetry, cleared]);

  const unreadCount = operationalAlerts.filter((a) => !readIds[a.id]).length;
  const initials = (user?.full_name || user?.username || "OP")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isDemo = Boolean(user?.is_demo || telemetry?.is_simulated);

  const wsBadge =
    connectionStatus === "connected"
      ? { label: "WS Live", variant: "nominal" as const }
      : connectionStatus === "reconnecting" || connectionStatus === "connecting"
        ? { label: "WS Reconnecting", variant: "warning" as const }
        : { label: "WS Offline", variant: "critical" as const };

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#050505] text-[#F0F6FC] relative ${
        settings.high_contrast ? "contrast-125 saturate-150" : ""
      } ${settings.reduced_motion ? "reduce-motion" : ""}`}
      style={{ fontSize: `${settings.font_size}px` }}
    >
      {/* Toast Stack */}
      <div className="fixed top-20 right-4 z-50 space-y-2 w-80 max-w-[calc(100vw-2rem)]" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`glass-card p-3.5 rounded-2xl flex items-start gap-3 border-l-4 ${
              toast.type === "danger"
                ? "border-neonRed"
                : toast.type === "warning"
                  ? "border-neonYellow"
                  : toast.type === "success"
                    ? "border-neonGreen"
                    : "border-neonCyan"
            }`}
          >
            <div className="flex-1 min-w-0">
              <h5 className="text-xs font-bold text-white uppercase tracking-wider font-outfit">{toast.title}</h5>
              <p className="text-xs text-neutral-300 mt-0.5 font-light leading-relaxed">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-neutral-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="sticky top-0 w-full glass-card border-b border-white/10 z-40 px-4 sm:px-6 py-3 flex justify-between items-center gap-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 shrink-0 hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-neonCyan rounded-lg p-0.5"
        >
          <div className="w-9 h-9 rounded-lg bg-neutral-900 border border-white/10 flex items-center justify-center">
            <div className="relative w-5 h-5 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-neonCyan/40" />
              <div className="absolute w-3.5 h-3.5 rounded-full border border-white/20" />
              <div className="w-1.5 h-1.5 rounded-full bg-neonCyan" />
            </div>
          </div>
          <div>
            <span className="font-outfit font-bold tracking-tight text-white leading-none text-sm block">
              StadiumMind
            </span>
            <span className="text-[9px] text-neutral-400 font-medium tracking-wide uppercase leading-none block mt-1">
              Operational Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1 bg-black/40 border border-white/10 px-1.5 py-1 rounded-xl">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-medium font-outfit transition-colors ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-neutral-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden sm:flex items-center gap-2">
            {isDemo && <StatusBadge label="DEMO / SIMULATED" variant="warning" />}
            <StatusBadge label={wsBadge.label} variant={wsBadge.variant} />
          </div>

          {/* Notification Center */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setProfileOpen(false);
                setCleared(false);
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notificationsOpen}
              className="p-2 hover:bg-white/5 rounded-xl border border-white/10 text-neutral-300 hover:text-white transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-neonCyan text-obsidian text-[9px] font-mono font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 glass-card rounded-2xl border border-white/15 p-4 space-y-3 z-50">
                <div className="flex justify-between items-center pb-2 border-b border-white/10">
                  <span className="text-xs font-bold text-white uppercase tracking-wider font-outfit">
                    Operational Alerts
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        operationalAlerts.forEach((a) => (next[a.id] = true));
                        setReadIds(next);
                      }}
                      className="text-[10px] text-neonCyan hover:underline font-mono"
                    >
                      Mark read
                    </button>
                    <button
                      type="button"
                      onClick={() => setCleared(true)}
                      className="text-[10px] text-neutral-400 hover:text-white font-mono"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {operationalAlerts.length === 0 ? (
                    <p className="text-center py-6 text-xs text-neutral-500 font-mono">
                      No active operational alerts.
                    </p>
                  ) : (
                    operationalAlerts.map((item) => (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-xl border text-xs ${
                          readIds[item.id] ? "bg-white/[0.02] border-white/5" : "bg-neonCyan/5 border-neonCyan/20"
                        }`}
                      >
                        <div className="font-bold text-white text-[11px]">{item.title}</div>
                        <p className="text-[11px] text-neutral-300 mt-0.5">{item.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotificationsOpen(false);
              }}
              aria-label="User Profile Menu"
              aria-expanded={profileOpen}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold text-xs text-white border border-white/15 focus:outline-none focus:ring-2 focus:ring-neonCyan"
            >
              {initials}
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 glass-card rounded-2xl border border-white/15 p-2.5 space-y-1 z-50">
                <div className="px-3 py-2 border-b border-white/10">
                  <div className="text-xs font-bold text-white truncate">{user?.full_name}</div>
                  <div className="text-[10px] text-neonCyan font-mono uppercase">
                    {user?.role} {user?.is_demo ? "(DEMO)" : ""}
                  </div>
                </div>
                <Link
                  href="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="block w-full text-left px-3 py-2 text-xs text-neutral-300 hover:text-white hover:bg-white/5 rounded-xl"
                >
                  Settings &amp; Preferences
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-neonRed hover:bg-neonRed/10 rounded-xl font-semibold"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileNavOpen}
            className="lg:hidden p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-neutral-300 hover:text-white"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden glass-card mx-4 mt-2 p-3 rounded-2xl border border-white/10 space-y-1 z-30"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-outfit font-semibold ${
                  active ? "bg-neonCyan/15 text-neonCyan" : "text-neutral-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}

      {/* Explicit Demo Mode Banner */}
      {isDemo && (
        <div className="bg-neonYellow/10 border-b border-neonYellow/20 px-4 py-1.5 text-center text-[11px] font-mono text-neonYellow">
          DEMO MODE ACTIVE — Telemetry, crowd loads, and responder coordinates are simulated by the backend for demonstration.
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">{children}</main>

      <footer className="p-4 sm:p-6 text-center text-xs text-neutral-500 border-t border-white/10">
        &copy; 2026 StadiumMind &mdash; AI Stadium Operations Platform
      </footer>
    </div>
  );
}
