import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  AlertTriangle,
  Banknote,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import InstallAppButton from '@/components/InstallAppButton';

export const revalidate = 0;

const workflowSteps = [
  {
    title: 'Verify site check-ins',
    description: 'Confirm check-ins against the assigned site boundary.',
    icon: MapPin,
  },
  {
    title: 'Review exceptions',
    description: 'Find attendance records that need a supervisor’s attention.',
    icon: AlertTriangle,
  },
  {
    title: 'Prepare payroll',
    description: 'Use reviewed attendance records to prepare monthly payroll.',
    icon: Banknote,
  },
];

export default function PublicHomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#121416] text-[#F4F5F7] selection:bg-[#C2410C] selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#121416]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
          >
            <img
              src="/logo.png"
              alt="CUBIQ Logo"
              width={36}
              height={36}
              className="h-9 w-9 rounded-xl object-contain bg-white p-0.5 border border-white/10 shrink-0"
            />
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-[#F4F5F7]">
                CUBIQ OPS
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 sm:gap-3"
          >
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#A3AAB7] hover:text-[#F4F5F7] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
            >
              How it works
            </a>

            <InstallAppButton
              variant="text"
              label="Download app"
              compactOnMobile
              className="text-xs sm:text-sm min-h-[44px]"
            />

            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#C2410C] hover:bg-[#A63608] text-white text-sm font-bold shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121416] focus-visible:ring-[#FF773D] shrink-0"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Hero Copy (First on Mobile and Left on Desktop) */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#F4F5F7] leading-[1.12]">
                  Site attendance. Payroll made simpler.
                </h1>
                <p className="text-base sm:text-lg text-[#A3AAB7] leading-relaxed max-w-xl">
                  Track check-ins, review attendance exceptions, and prepare payroll across your sites.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#C2410C] hover:bg-[#A63608] text-white text-sm sm:text-base font-bold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121416] focus-visible:ring-[#FF773D]"
                >
                  <span>Sign in</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-3 rounded-xl text-sm sm:text-base font-semibold text-[#F4F5F7] hover:text-[#FF773D] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
                >
                  <span>See how it works</span>
                  <ArrowRight className="w-4 h-4 text-[#FF773D]" />
                </a>
              </div>
            </div>

            {/* Hero Site Photo + Attendance Overlay */}
            <div className="lg:col-span-6">
              <div className="relative">
                <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-white/[0.1] bg-[#181B1F] shadow-2xl">
                  <Image
                    src="/hero-supervisor.jpg"
                    alt="Site supervisor in a hard hat and high-visibility safety vest checking attendance on a smartphone at an interior construction site"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#121416]/65 via-transparent to-transparent"
                  />
                </div>

                {/* Compact "Site attendance" Preview Card (Overlay on md+, below photo on mobile) */}
                <div className="mt-3 md:mt-0 md:absolute md:bottom-4 md:right-4 md:w-72 rounded-xl bg-[#16191D]/95 backdrop-blur-md border border-white/[0.12] p-4 shadow-xl">
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.08]">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F4F5F7]">
                      Site attendance
                    </span>
                    <span className="text-[11px] font-medium text-[#A3AAB7]">
                      Today
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F5F7]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        Checked in
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-300">
                        On site
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F5F7]">
                        <Clock className="w-3.5 h-3.5 text-[#FF773D] shrink-0" />
                        Needs review
                      </span>
                      <span className="text-[11px] font-semibold text-[#FF773D]">
                        Exception
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section
          id="how-it-works"
          className="border-t border-white/[0.08] bg-[#15181B]/60 scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                From site check-in to payroll
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {workflowSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.title}
                    className="rounded-2xl bg-[#181B1F] border border-white/[0.08] p-6 space-y-4"
                  >
                    <div className="w-10 h-10 rounded-xl border border-[#FF773D]/35 bg-[#FF5A1F]/10 text-[#FF773D] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-[#F4F5F7]">
                        {step.title}
                      </h3>
                      <p className="text-sm text-[#A3AAB7] leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#121416]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="CUBIQ Logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg object-contain bg-white p-0.5 border border-white/10"
              />
              <span className="font-extrabold text-sm tracking-tight text-[#F4F5F7]">
                CUBIQ OPS
              </span>
            </div>
            <p className="text-xs text-[#A3AAB7]">
              Build and Developed by MD Ejazuddin Jamadar | Software &amp; Platform Engineer
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-5 text-sm">
            <a
              href="#how-it-works"
              className="inline-flex items-center min-h-[44px] px-2 text-[#A3AAB7] hover:text-[#F4F5F7] transition rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
            >
              How it works
            </a>
            <InstallAppButton
              variant="text"
              label="Download app"
              className="min-h-[44px]"
            />
            <Link
              href="/login"
              className="inline-flex items-center min-h-[44px] px-3 text-[#FF773D] hover:text-[#FFA075] font-semibold transition rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
