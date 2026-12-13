'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { loginAction } from '@/app/actions/auth';
import {
  ArrowRight,
  Loader2,
  ShieldAlert,
  Eye,
  EyeOff,
  MapPin,
  AlertTriangle,
  Banknote,
  Code2,
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';

const overviewPoints = [
  {
    icon: MapPin,
    title: 'Site attendance',
    text: 'Check in crews inside each assigned work site boundary.',
  },
  {
    icon: AlertTriangle,
    title: 'Exception review',
    text: 'Catch late arrivals and missed check-outs before payroll closes.',
  },
  {
    icon: Banknote,
    title: 'Monthly payroll',
    text: 'Calculate payable hours, half days, and leaves from verified logs.',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      nextFieldErrors.username = 'Enter your username or email.';
    }
    if (!password) {
      nextFieldErrors.password = 'Enter your password.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    const formData = new FormData();
    formData.append('username', username.trim());
    formData.append('password', password);

    try {
      const res = await loginAction(formData);
      if (!res.success) {
        setError(res.error || 'Invalid username or password.');
        setLoading(false);
      } else {
        router.push(res.redirectUrl || '/admin');
        router.refresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-storm-50 dark:bg-[#121416] text-storm-900 dark:text-[#F4F5F7] transition-colors duration-200">
      {/* Header */}
      <header className="w-full border-b border-storm-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#121416]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
          >
            <img
              src="/logo.png"
              alt="CUBIQ Logo"
              width={36}
              height={36}
              className="h-9 w-9 object-contain rounded-xl border border-storm-200 dark:border-white/10 bg-white p-0.5 shrink-0"
            />
            <span className="font-extrabold text-base tracking-tight text-storm-900 dark:text-[#F4F5F7]">
              CUBIQ OPS
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <InstallAppButton
              variant="outline"
              label="Download app"
              compactOnMobile
              className="min-h-[40px]"
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Desktop Left Column */}
          <div className="hidden lg:flex lg:col-span-6 flex-col space-y-6">
            <div className="space-y-3">
              <h1 className="text-3xl font-extrabold tracking-tight text-storm-900 dark:text-[#F4F5F7]">
                Site attendance and payroll
              </h1>
              <p className="text-base text-storm-600 dark:text-[#A3AAB7] leading-relaxed">
                Manage field check-ins, review attendance exceptions, and prepare monthly pay across active sites.
              </p>
            </div>

            <div className="space-y-3">
              {overviewPoints.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-[#181B1F] border border-storm-200 dark:border-white/[0.08]"
                  >
                    <div className="w-9 h-9 rounded-lg border border-safety-500/30 bg-safety-500/10 text-[#B83609] dark:text-[#FF773D] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7]">
                        {item.title}
                      </h2>
                      <p className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-0.5 leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Focused Sign-In Card */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="w-full max-w-[420px] rounded-2xl bg-white dark:bg-[#181B1F] border border-storm-200 dark:border-white/[0.09] p-6 sm:p-8 shadow-sm">
              <div className="space-y-1.5">
                <h2 className="text-2xl font-extrabold tracking-tight text-storm-900 dark:text-[#F4F5F7]">
                  Sign in to Cubiq
                </h2>
                <p className="text-sm text-storm-600 dark:text-[#A3AAB7]">
                  Use your assigned account to access your workspace.
                </p>
              </div>

              <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/40 rounded-xl text-xs sm:text-sm font-medium text-red-800 dark:text-red-200 flex items-start gap-2.5"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="username"
                    className="block text-sm font-semibold text-storm-800 dark:text-[#F4F5F7] mb-1.5"
                  >
                    Username or email
                  </label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => ({ ...prev, username: undefined }));
                      }
                    }}
                    placeholder="Enter username or email"
                    aria-invalid={Boolean(fieldErrors.username)}
                    className="block w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white dark:bg-[#121416] border border-storm-300 dark:border-white/15 rounded-xl text-storm-900 dark:text-[#F4F5F7] placeholder:text-storm-500 dark:placeholder:text-[#7D8594] focus:outline-none focus:ring-2 focus:ring-[#FF773D] focus:border-transparent transition"
                  />
                  {fieldErrors.username && (
                    <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                      {fieldErrors.username}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-storm-800 dark:text-[#F4F5F7] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                      }}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(fieldErrors.password)}
                      className="block w-full min-h-[44px] pl-3.5 pr-12 py-2.5 text-sm bg-white dark:bg-[#121416] border border-storm-300 dark:border-white/15 rounded-xl text-storm-900 dark:text-[#F4F5F7] placeholder:text-storm-500 dark:placeholder:text-[#7D8594] focus:outline-none focus:ring-2 focus:ring-[#FF773D] focus:border-transparent transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-storm-500 dark:text-[#A3AAB7] hover:text-storm-900 dark:hover:text-white rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] transition"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div className="text-xs text-storm-600 dark:text-[#A3AAB7]">
                  Need password help? <span className="font-semibold text-storm-800 dark:text-[#F4F5F7]">Contact your administrator</span>.
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-[#C2410C] hover:bg-[#A63608] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#181B1F] focus-visible:ring-[#FF773D] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Compact Footer */}
      <footer className="w-full border-t border-storm-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#121416] py-4 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-storm-600 dark:text-[#A3AAB7]">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-semibold text-storm-800 dark:text-[#F4F5F7]">CUBIQ OPS</span>
            <Link href="/privacy" className="hover:text-[#B83609] dark:hover:text-[#FF773D] transition">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#B83609] dark:hover:text-[#FF773D] transition">
              Terms
            </Link>
          </div>
          <div className="inline-flex items-center gap-1.5 text-center">
            <Code2 className="w-3.5 h-3.5 text-[#B83609] dark:text-[#FF773D] shrink-0" />
            <span>
              Build and Developed by <strong className="font-semibold text-storm-900 dark:text-[#F4F5F7]">MD Ejazuddin Jamadar</strong> | Software &amp; Platform Engineer
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
