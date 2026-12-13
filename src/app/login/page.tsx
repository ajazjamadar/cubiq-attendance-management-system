'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loginAction } from '@/app/actions/auth';
import {
  Lock,
  User,
  ArrowRight,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Eye,
  EyeOff,
  MapPin,
  Banknote,
  Code2,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData();
    formData.append('username', username);
    formData.append('password', password);

    try {
      const res = await loginAction(formData);
      if (!res.success) {
        setError(res.error || 'Failed to authenticate');
        setLoading(false);
      } else {
        router.push(res.redirectUrl || '/');
        router.refresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-storm-50 dark:bg-matte-950 bg-industrial-grid text-storm-900 dark:text-storm-50 transition-colors duration-300 relative overflow-hidden">
      {/* Subtle Storm Grey & Safety Orange Ambient Depth */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-safety-500/8 dark:bg-safety-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-storm-400/15 dark:bg-storm-700/15 rounded-full blur-3xl pointer-events-none" />

      {/* Top Minimal Glass Header */}
      <header className="w-full glass-bar border-b sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="CUBIQ Logo"
              className="h-9 w-9 object-contain rounded-xl border border-storm-200 dark:border-white/10 bg-white dark:bg-matte-800 p-0.5 shadow-2xs"
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-storm-900 dark:text-white">
                  CUBIQ
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-safety-600 dark:text-safety-400 bg-safety-500/12 border border-safety-500/30 px-1.5 py-0.5 rounded-md">
                  OPS
                </span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-storm-500 dark:text-storm-400">
                Interior & Modular
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <InstallAppButton />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Showcase */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12 relative z-10">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Industrial Field Overview */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white/80 dark:bg-matte-900/80 backdrop-blur-md text-safety-600 dark:text-safety-400 border border-storm-200 dark:border-white/10 w-fit shadow-2xs">
              <Compass className="w-3.5 h-3.5 text-safety-500" />
              <span>Field Operations & Workforce Control</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-storm-900 dark:text-white leading-tight">
                GPS Geofenced Attendance & Automated Payroll
              </h1>
              <p className="text-sm xl:text-base text-storm-600 dark:text-storm-300 leading-relaxed">
                Precision site attendance tracking with Haversine geofence radius enforcement, shift classification, and automated monthly salary computation.
              </p>
            </div>

            {/* Minimal Glass Feature Cards */}
            <div className="space-y-3 pt-1">
              <div className="glass-panel flex items-start gap-3.5 p-4 rounded-2xl">
                <div className="p-2.5 rounded-xl bg-safety-500/12 text-safety-600 dark:text-safety-400 shrink-0 border border-safety-500/25">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-storm-900 dark:text-white uppercase tracking-wide">
                    GPS Geofence Verification
                  </h4>
                  <p className="text-xs text-storm-600 dark:text-storm-400 mt-0.5 leading-relaxed">
                    Radius boundary enforcement ensures worker check-ins occur strictly inside active site coordinates.
                  </p>
                </div>
              </div>

              <div className="glass-panel flex items-start gap-3.5 p-4 rounded-2xl">
                <div className="p-2.5 rounded-xl bg-storm-100 dark:bg-matte-800 text-storm-800 dark:text-storm-200 shrink-0 border border-storm-200 dark:border-white/10">
                  <Banknote className="w-4 h-4 text-safety-500" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-storm-900 dark:text-white uppercase tracking-wide">
                    Automated Salary & Leaves Engine
                  </h4>
                  <p className="text-xs text-storm-600 dark:text-storm-400 mt-0.5 leading-relaxed">
                    Computes full shifts, half days (4-7h), and auto-deducted leaves on a configurable monthly working base.
                  </p>
                </div>
              </div>

              <div className="glass-panel flex items-start gap-3.5 p-4 rounded-2xl">
                <div className="p-2.5 rounded-xl bg-storm-100 dark:bg-matte-800 text-storm-800 dark:text-storm-200 shrink-0 border border-storm-200 dark:border-white/10">
                  <ShieldCheck className="w-4 h-4 text-safety-500" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-storm-900 dark:text-white uppercase tracking-wide">
                    Multi-Role Architecture
                  </h4>
                  <p className="text-xs text-storm-600 dark:text-storm-400 mt-0.5 leading-relaxed">
                    Dedicated portals for Executive Admins and Site Supervisors with instant CSV audit exports.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6 pt-1 text-xs text-storm-600 dark:text-storm-400 font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-safety-500" />
                <span>Real-Time Telemetry</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-safety-500" />
                <span>PostgreSQL & Sheets Sync</span>
              </div>
            </div>
          </div>

          {/* Right Column: Minimal Glass Login Card */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md glass-panel rounded-3xl p-7 sm:p-9 relative overflow-hidden">
              {/* Top Safety Orange Accent Strip */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-safety-500" />

              {/* Brand Centerpiece */}
              <div className="text-center pt-1">
                <div className="inline-flex p-3 rounded-2xl bg-storm-100/80 dark:bg-matte-800/90 border border-storm-200 dark:border-white/10 shadow-sm">
                  <img
                    src="/logo.png"
                    alt="CUBIQ"
                    className="h-14 w-14 object-contain"
                  />
                </div>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-storm-900 dark:text-white">
                  Portal Sign In
                </h2>
                <p className="mt-1 text-xs text-storm-500 dark:text-storm-400">
                  Authenticate to access your CUBIQ operations workspace
                </p>
              </div>

              {/* Login Form */}
              <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
                {error && (
                  <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Username Input */}
                <div>
                  <label
                    htmlFor="username"
                    className="block text-[11px] font-bold uppercase tracking-wider text-storm-600 dark:text-storm-300 mb-1.5"
                  >
                    Username or Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-storm-400">
                      <User className="h-4 w-4" />
                    </div>
                    <input
                      id="username"
                      name="username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin or supervisor"
                      className="block w-full pl-10 pr-3.5 py-2.5 text-sm bg-white/90 dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white placeholder:text-storm-400 focus:outline-none focus:ring-2 focus:ring-safety-500 focus:border-transparent transition"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <label
                    htmlFor="password"
                    className="block text-[11px] font-bold uppercase tracking-wider text-storm-600 dark:text-storm-300 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-storm-400">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="block w-full pl-10 pr-10 py-2.5 text-sm bg-white/90 dark:bg-matte-850 border border-storm-200 dark:border-white/10 rounded-xl text-storm-900 dark:text-white placeholder:text-storm-400 focus:outline-none focus:ring-2 focus:ring-safety-500 focus:border-transparent transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-storm-400 hover:text-storm-800 dark:hover:text-white transition"
                      tabIndex={-1}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-md text-sm font-bold text-white bg-safety-500 hover:bg-safety-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-safety-500 transition disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying Access...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Portal</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Security Pill */}
              <div className="mt-6 pt-5 border-t border-storm-200 dark:border-white/[0.08] text-center">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-storm-500 dark:text-storm-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-safety-500" />
                  Encrypted Session • GPS Geofenced Verification
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Developer Credit Footer */}
      <footer className="w-full py-4 px-4 sm:px-6 relative z-10 border-t border-storm-200 dark:border-white/[0.08] bg-white/70 dark:bg-matte-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="text-xs text-storm-500 dark:text-storm-400 flex items-center gap-2">
            <span className="font-semibold text-storm-800 dark:text-storm-200">
              CUBIQ Systems
            </span>
            <span>•</span>
            <span>Attendance & Platform Engine v2.0</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-storm-100/90 dark:bg-matte-900/90 border border-storm-200 dark:border-white/10 text-xs shadow-2xs">
            <Code2 className="w-3.5 h-3.5 text-safety-500 shrink-0" />
            <span className="text-storm-700 dark:text-storm-300 font-medium">
              Build and Developed by <strong className="font-bold text-storm-900 dark:text-white">MD Ejazuddin Jamadar</strong> | <span className="text-safety-600 dark:text-safety-400 font-semibold">Software & Platform Engineer</span>.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
