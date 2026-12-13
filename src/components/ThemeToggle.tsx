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
    return <div className="w-9 h-9 rounded-xl bg-storm-100 dark:bg-matte-800 animate-pulse" />;
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className="p-2 rounded-xl text-storm-700 dark:text-storm-200 hover:text-safety-600 dark:hover:text-safety-400 bg-white/80 dark:bg-matte-800/80 hover:bg-storm-100 dark:hover:bg-matte-700 backdrop-blur-md transition border border-storm-200 dark:border-white/10 shadow-2xs"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label="Toggle theme"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-safety-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-storm-700 transition-transform hover:-rotate-12" />
      )}
    </button>
  );
}
