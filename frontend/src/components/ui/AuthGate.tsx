"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  Compass,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEMO_VIEWER_CREDENTIALS } from "@/lib/config";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    user,
    loading,
    apiStatus,
    apiError,
    demoModeAvailable,
    login,
    loginAsDemoViewer,
    retryConnection,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070b12] text-slate-100 p-6">
        <div className="glass-card p-8 rounded-2xl max-w-md w-full space-y-4 text-center">
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/30 mx-auto flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-blue-400" />
          </div>
          <h2 className="text-lg font-outfit font-bold text-white">Initializing StadiumMind</h2>
          <p className="text-xs text-slate-400 font-mono">Checking backend health and active session...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <>{children}</>;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoViewerLogin = async () => {
    setError(null);
    setDemoSubmitting(true);
    try {
      await loginAsDemoViewer();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to authenticate demo viewer account.");
    } finally {
      setDemoSubmitting(false);
    }
  };

  const isBusy = submitting || demoSubmitting;

  const statusMeta = {
    connected: {
      label: "Backend Connected",
      color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
      Icon: Wifi,
    },
    connecting: {
      label: "Connecting...",
      color: "text-sky-400 bg-sky-500/10 border-sky-500/25",
      Icon: RefreshCw,
    },
    reconnecting: {
      label: "Reconnecting...",
      color: "text-amber-400 bg-amber-500/10 border-amber-500/25",
      Icon: RefreshCw,
    },
    disconnected: {
      label: "Backend Disconnected",
      color: "text-rose-400 bg-rose-500/10 border-rose-500/25",
      Icon: WifiOff,
    },
  }[apiStatus];

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Brand Identity & Platform Overview */}
        <div className="lg:col-span-6 glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center">
                  <div className="relative w-5 h-5 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border border-blue-400/50" />
                    <div className="w-2 h-2 rounded-full bg-blue-400" />
                  </div>
                </div>
                <div>
                  <span className="font-outfit font-bold text-lg text-white tracking-tight block leading-none">
                    StadiumMind
                  </span>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mt-1 block">
                    Stadium Operations Platform
                  </span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border ${statusMeta.color}`}
              >
                <StatusIcon className="w-3 h-3" aria-hidden="true" />
                {statusMeta.label}
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-outfit font-bold text-white tracking-tight leading-snug">
                Unified Venue Telemetry, Crowd Intelligence &amp; Dispatch Control
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Monitor live gate throughput, coordinate field responders with human-in-the-loop approval, and test
                capacity scenarios in an integrated operations console.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Activity className="w-4 h-4 text-blue-400" aria-hidden="true" /> Command Center
                </div>
                <p className="text-xs text-slate-400">Real-time occupancy, gate loads, and transit telemetry.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Compass className="w-4 h-4 text-sky-400" aria-hidden="true" /> Digital Twin &amp; Copilot
                </div>
                <p className="text-xs text-slate-400">Live sector entity tracking and accessible wayfinding.</p>
              </div>
            </div>
          </div>

          {/* Public Demo Access Section */}
          <div className="p-4 sm:p-5 rounded-xl bg-blue-950/35 border border-blue-500/25 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-outfit font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Explore Demo (Read-Only Viewer)
              </span>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                {demoModeAvailable ? "Demo Mode Active" : "Requires Demo Backend"}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Evaluate the Command Center, Digital Twin, Fan Copilot, Reports, and Simulator with a seeded read-only
              account:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Demo Email</span>
                <span className="text-white select-all">{DEMO_VIEWER_CREDENTIALS.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Demo Password</span>
                <span className="text-white select-all">{DEMO_VIEWER_CREDENTIALS.password}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDemoViewerLogin}
              disabled={isBusy || apiStatus === "disconnected"}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-outfit font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {demoSubmitting ? "Authenticating Viewer Session..." : "Continue as Viewer"}
            </button>
          </div>
        </div>

        {/* Right: Sign-In Form */}
        <div className="lg:col-span-6 glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-center space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-outfit font-bold text-white">Sign in to Console</h2>
            <p className="text-xs text-slate-400">
              Authenticate with your assigned StadiumMind credentials or use the Demo Viewer access.
            </p>
          </div>

          {apiError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{apiError}</span>
              </div>
              <button
                type="button"
                onClick={retryConnection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-[11px] font-medium"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry Connection
              </button>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-medium text-slate-300 block">
                Email or Username
              </label>
              <input
                id="auth-email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@stadium.org or viewer@stadiummind.demo"
                disabled={isBusy}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-medium text-slate-300 block">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={isBusy}
                  className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-white text-slate-950 font-outfit font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Role-based access control is enforced by the FastAPI backend. Demo Viewer sessions have read-only access and
            cannot trigger, approve, or dispatch emergency incidents.
          </p>
        </div>
      </div>
    </div>
  );
}
