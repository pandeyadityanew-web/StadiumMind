"use client";

import React, { useState } from "react";
import { ShieldCheck, Lock, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { UserRole } from "@/types/stadium";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, demoModeAvailable, backendMode, login, startDemoSession } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white p-6">
        <div className="glass-card p-8 rounded-3xl max-w-md w-full space-y-4 border border-white/10 text-center">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-white/10 mx-auto flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-neonCyan" />
          </div>
          <h2 className="text-lg font-outfit font-bold">Initializing StadiumMind...</h2>
          <p className="text-xs text-neutral-400 font-mono">Verifying session and backend telemetry status</p>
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
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: UserRole) => {
    setError(null);
    setSubmitting(true);
    try {
      await startDemoSession(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start demo session.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white p-4 sm:p-6">
      <div className="w-full max-w-md glass-card p-6 sm:p-8 rounded-3xl space-y-6 border border-white/10">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-white/10 mx-auto flex items-center justify-center">
            <div className="relative w-6 h-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-neonCyan/40" />
              <div className="absolute w-4 h-4 rounded-full border border-white/20" />
              <div className="w-2 h-2 rounded-full bg-neonCyan" />
            </div>
          </div>
          <h1 className="text-2xl font-bold font-outfit tracking-tight">StadiumMind</h1>
          <p className="text-xs text-neutral-400">Operational Intelligence &amp; Command Authentication</p>
        </div>

        {backendMode === "unreachable" && (
          <div
            role="alert"
            className="text-xs text-neonYellow bg-neonYellow/10 border border-neonYellow/25 p-3 rounded-2xl flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Backend API is currently unreachable. Verify the server is running and NEXT_PUBLIC_API_URL is configured.</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-username" className="text-[11px] text-neutral-300 font-mono uppercase tracking-wider block">
              Operator Username
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter assigned username"
              className="w-full bg-neutral-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-neonCyan"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="text-[11px] text-neutral-300 font-mono uppercase tracking-wider block">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full bg-neutral-900 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-neonCyan"
              required
            />
          </div>

          {error && (
            <div role="alert" className="text-xs text-neonRed font-mono bg-neonRed/10 border border-neonRed/25 p-3 rounded-xl">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-neonCyan hover:bg-cyan-400 text-obsidian font-extrabold rounded-2xl text-xs transition-colors font-outfit flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {submitting ? "Authenticating..." : "Sign In to Command Center"}
          </button>
        </form>

        {demoModeAvailable && (
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-neonYellow flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Demo Environment Active
              </span>
              <span className="text-[10px] text-neutral-500 font-mono">Simulated Telemetry</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo("operator")}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-white transition-colors"
              >
                Demo Operator
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo("admin")}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-white transition-colors"
              >
                Demo Admin
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo("viewer")}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-white transition-colors"
              >
                Demo Viewer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
