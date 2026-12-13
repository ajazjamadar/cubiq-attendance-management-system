import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Users, MapPin, ClipboardCheck } from 'lucide-react';
import InstallAppButton from '@/components/InstallAppButton';
import ThemeToggle from '@/components/ThemeToggle';
import BrandMark from '@/components/BrandMark';

export const revalidate = 0;

const featureCards = [
  {
    title: 'Employee records',
    description: 'Keep employee details and site assignments up to date.',
    icon: Users,
  },
  {
    title: 'Site attendance',
    description: 'Track check-ins and check-outs across assigned sites.',
    icon: MapPin,
  },
  {
    title: 'Attendance review',
    description: 'Find missed punches and records that need correction.',
    icon: ClipboardCheck,
  },
];

export default function PublicHomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-storm-50 dark:bg-[#121416] text-storm-900 dark:text-[#F4F5F7] transition-colors duration-200 selection:bg-[#C2410C] selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-storm-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#121416]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 sm:gap-3 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] shrink-0"
          >
            <BrandMark variant="auto" size={34} className="h-8 w-8 sm:h-9 sm:w-9" />
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-storm-900 dark:text-[#F4F5F7]">
              CUBIQ OPS
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2 sm:gap-2.5"
          >
            <InstallAppButton
              variant="outline"
              label="Download app"
              compactOnMobile
              className="min-h-[40px]"
            />

            <ThemeToggle />

            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[40px] px-4 sm:px-5 rounded-xl bg-[#C2410C] hover:bg-[#A63608] text-white text-xs sm:text-sm font-bold shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#121416] focus-visible:ring-[#FF773D] shrink-0"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 sm:pt-12 sm:pb-14 lg:pt-14 lg:pb-16 space-y-8 sm:space-y-10 lg:space-y-12">
          {/* Hero Section */}
          <section
            aria-labelledby="home-hero-heading"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
          >
            {/* Copy Column (First on Mobile, Left on Desktop) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3.5 sm:space-y-4">
                <h1
                  id="home-hero-heading"
                  className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-storm-900 dark:text-[#F4F5F7] leading-[1.12]"
                >
                  Employee management &amp; attendance
                </h1>
                <p className="text-base sm:text-[17px] text-storm-600 dark:text-[#A3AAB7] leading-relaxed max-w-lg">
                  Manage employee records, track site check-ins and check-outs, and review attendance exceptions.
                </p>
              </div>

              <div>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-[46px] px-6 py-3 rounded-xl bg-[#C2410C] hover:bg-[#A63608] text-white text-sm sm:text-base font-bold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-storm-50 dark:focus-visible:ring-offset-[#121416] focus-visible:ring-[#FF773D]"
                >
                  Sign in to Cubiq
                </Link>
              </div>
            </div>

            {/* Hero Photo Column (Consistent Crop & Image in Both Themes) */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-storm-200 dark:border-white/[0.1] bg-storm-100 dark:bg-[#181B1F] shadow-sm">
                <Image
                  src="/hero-office.jpg"
                  alt="Cubiq staff member checking mobile attendance inside a finished office with oak modular workstations and black-framed glass partitions"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover object-[center_25%]"
                />
              </div>
            </div>
          </section>

          {/* Feature Cards */}
          <section aria-label="Portal capabilities">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {featureCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl bg-white dark:bg-[#181B1F] border border-storm-200 dark:border-white/[0.08] p-5 sm:p-6 flex items-start gap-4 shadow-xs"
                  >
                    <div
                      aria-hidden="true"
                      className="w-11 h-11 rounded-xl border border-[#FED7C3] dark:border-[#C2410C]/45 bg-[#FFF1EA] dark:bg-[#5E2008] text-[#C2410C] dark:text-[#FF8C5A] flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-base font-bold text-storm-900 dark:text-[#F4F5F7] leading-snug">
                        {card.title}
                      </h2>
                      <p className="text-sm text-storm-600 dark:text-[#A3AAB7] leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-storm-200 dark:border-white/[0.08] bg-storm-50 dark:bg-[#121416]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-storm-600 dark:text-[#A3AAB7]">
          <p className="text-center sm:text-left">
            Contact your administrator for access.
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="inline-flex items-center min-h-[40px] px-1 text-storm-600 dark:text-[#A3AAB7] hover:text-[#B83609] dark:hover:text-[#FF773D] rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="inline-flex items-center min-h-[40px] px-1 text-storm-600 dark:text-[#A3AAB7] hover:text-[#B83609] dark:hover:text-[#FF773D] rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D]"
            >
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
