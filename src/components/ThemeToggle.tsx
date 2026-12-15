'use client';

import { useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      const stored = localStorage.getItem('cubic_theme');
      document.documentElement.classList.toggle('dark', stored === 'dark' || (!stored && preference.matches));
    }
    preference.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    return () => {
      preference.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('cubic_theme', isDark ? 'dark' : 'light');
    } catch {
      // The current page can still switch themes when storage is unavailable.
    }
  }

  return (
    <button type="button" className="theme-control" onClick={toggleTheme} title="Toggle light and dark theme" aria-label="Toggle light and dark theme">
      <Moon className="theme-moon" size={17} aria-hidden="true" />
      <Sun className="theme-sun" size={17} aria-hidden="true" />
    </button>
  );
}
