import React from 'react';
import BrandMark from '@/components/BrandMark';

export default function GlobalLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-storm-50 dark:bg-[#1C1D20] text-storm-900 dark:text-[#F4F5F7] p-6">
      <div className="glass-panel rounded-2xl p-8 flex flex-col items-center gap-4 max-w-xs w-full text-center">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-2xl border-2 border-storm-200 dark:border-white/10 border-t-brand-700 animate-spin" />
          <div className="absolute flex items-center justify-center">
            <BrandMark variant="auto" size={28} className="w-7 h-7" />
          </div>
        </div>
        <div>
          <p className="text-sm font-bold text-storm-900 dark:text-[#F4F5F7] tracking-tight">
            Loading CUBIQ OPS
          </p>
          <p className="text-xs text-storm-600 dark:text-[#A3AAB7] mt-1">
            Preparing your workspace...
          </p>
        </div>
      </div>
    </div>
  );
}
