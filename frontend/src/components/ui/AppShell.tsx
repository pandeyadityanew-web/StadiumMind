"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart2,
  Bell,
  FileText,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Play,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTelemetry } from "@/context/TelemetryContext";
import { StatusBadge } from "./StatusBadge";

const NAV_GROUPS = [
  {
    title: "Operations",
    items: [
      { href: "/dashboard", label: "Command Center", icon: BarChart2 },
      { href: "/digital-twin", label: "Digital Twin", icon: Map },
      { href: "/emergency", label: "Emergency", icon: AlertTriangle },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { href: "/copilot", label: "Fan Copilot", icon: MessageSquare },
      { href: "/reports", label: "Reports & Analytics", icon: FileText },
      { href: "/simulator", label: "Simulator", icon: Play },
    ],
  },
  {
    title: "System",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, settings, apiStatus, retryConnection, logout } = useAuth();
  const { telemetry, connectionStatus, toasts, dismissToast } = useTelemetry();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});
  const [cleared, setCleared] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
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

  const operationalAlerts = React.useMemo(() => {
    if (cleared || !telemetry) return [];
    const items: { id: string; title: string; message: string }[] = [];
    for (const inc of telemetry.incidents || []) {
      items.push({
        id: `inc-${inc.id}`,
        title: `${inc.category.toUpperCase()} (${inc.status.replace("_", " ")})`,
        message: `${inc.location}: ${inc.description}`,
      });
    }
    for (const [gate, data] of Object.entries(telemetry.crowd?.gates || {})) {
      if (data.load_percentage >= 85) {
        items.push({
          id: `gate-${gate}`,
          title: `High Load: ${gate}`,
          message: `Current load ${data.load_percentage}% (~${data.wait_time_mins}m wait).`,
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

  const effectiveConn =
    apiStatus === "disconnected"
      ? { label: "Disconnected", variant: "critical" as const }
      : connectionStatus === "connected" && apiStatus === "connected"
        ? { label: "Connected", variant: "nominal" as const }
        : connectionStatus === "reconnecting" || apiStatus === "reconnecting"
          ? { label: "Reconnecting", variant: "warning" as const }
          : { label: "Connecting", variant: "info" as const };

  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "User";

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 space-y-6">
      <div className="space-y-6">
        <Link
          href="/dashboard"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-3 px-2 py-1 rounded-xl hover:bg-white/[0.03]"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center shrink-0">
            <div className="relative w-4 h-4 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-blue-400/50" />
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
            </div>
          </div>
          <div>
            <span className="font-outfit font-bold text-sm text-white block leading-none">StadiumMind</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mt-1">
              Control Center
            </span>
          </div>
        </Link>

        <nav aria-label="Primary Navigation" className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 text-[10px] font-mono uppercase tracking-widest text-slate-500">
                {group.title}
              </div>
              {group.items.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors border-l-2 ${
                      active
                        ? "bg-blue-500/15 text-white border-blue-400"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04] border-transparent"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? "text-blue-400" : "text-slate-500"}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* User Profile & Role Indicator */}
      <div className="pt-4 border-t border-slate-800/80 space-y-3">
        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-xs font-bold text-blue-300 shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{user?.full_name}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-mono uppercase text-blue-300">{roleLabel}</span>
              {isDemo && (
                <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                  DEMO
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/30 text-xs font-medium text-slate-300 hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen flex bg-[#070b12] text-slate-100 ${
        settings.high_contrast ? "contrast-125 saturate-150" : ""
      } ${settings.reduced_motion ? "reduce-motion" : ""}`}
      style={{ fontSize: `${settings.font_size}px` }}
    >
      {/* Toast Stack */}
      <div className="fixed top-16 right-4 z-50 space-y-2 w-80 max-w-[calc(100vw-2rem)]" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`glass-card p-3.5 rounded-xl flex items-start gap-3 border-l-4 ${
              toast.type === "danger"
                ? "border-rose-500"
                : toast.type === "warning"
                  ? "border-amber-400"
                  : toast.type === "success"
                    ? "border-emerald-400"
                    : "border-blue-400"
            }`}
          >
            <div className="flex-1 min-w-0">
              <h5 className="text-xs font-bold text-white font-outfit">{toast.title}</h5>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 bg-[#090e18] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#090e18] border-r border-slate-800 h-full z-10 overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b12]/90 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileNavOpen}
              className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono">
              <span>STADIUMMIND OPS</span>
              <span>/</span>
              <span className="text-slate-200 uppercase">
                {pathname.replace("/", "").replace("-", " ") || "Command Center"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {isDemo && <StatusBadge label="DEMO TELEMETRY" variant="warning" />}
            <StatusBadge label={`API: ${effectiveConn.label}`} variant={effectiveConn.variant} />
            {apiStatus === "disconnected" && (
              <button
                type="button"
                onClick={retryConnection}
                className="px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[10px] font-mono text-rose-200 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
              </button>
            )}

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setCleared(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notificationsOpen}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-500 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 glass-card rounded-2xl p-4 space-y-3 z-50">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-800">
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
                        className="text-[10px] text-blue-400 hover:underline font-mono"
                      >
                        Mark read
                      </button>
                      <button
                        type="button"
                        onClick={() => setCleared(true)}
                        className="text-[10px] text-slate-400 hover:text-white font-mono"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {operationalAlerts.length === 0 ? (
                      <p className="text-center py-6 text-xs text-slate-500 font-mono">
                        No active operational alerts.
                      </p>
                    ) : (
                      operationalAlerts.map((item) => (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-xl border text-xs ${
                            readIds[item.id]
                              ? "bg-slate-900/40 border-slate-800"
                              : "bg-blue-500/10 border-blue-500/25"
                          }`}
                        >
                          <div className="font-bold text-white text-[11px]">{item.title}</div>
                          <p className="text-[11px] text-slate-300 mt-0.5">{item.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {isDemo && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-center text-[11px] font-mono text-amber-200">
            DEMO MODE — Live telemetry, gate loads, and responder positions are simulated for evaluation. Session role:{" "}
            <strong className="uppercase">{roleLabel}</strong>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">{children}</main>

        <footer className="px-6 py-4 text-center text-xs text-slate-500 border-t border-slate-800/80">
          &copy; 2026 StadiumMind &mdash; Enterprise Stadium Operations Platform
        </footer>
      </div>
    </div>
  );
}
