'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('cubic_theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const active = stored ? stored === 'dark' : prefersDark;

    setIsDark(active);
    if (active) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cubic_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cubic_theme', 'light');
    }
  };

  if (!mounted) {
    return <div className="w-10 h-10 rounded-xl bg-storm-100 dark:bg-matte-800 animate-pulse" />;
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center p-2 rounded-xl text-storm-700 dark:text-[#F4F5F7] hover:text-[#B83609] dark:hover:text-[#FF773D] bg-white/90 dark:bg-[#1D2026] hover:bg-storm-100 dark:hover:bg-[#252A32] transition border border-storm-300 dark:border-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF773D] cursor-pointer"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#FF773D]" />
      ) : (
        <Moon className="w-4 h-4 text-storm-700" />
      )}
    </button>
  );
}
