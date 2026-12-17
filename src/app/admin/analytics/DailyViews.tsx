'use client';

import { useState } from 'react';

const fullDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
});
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

export default function DailyViews({ daily }: { daily: { date: string; views: number }[] }) {
  const [selected, setSelected] = useState(daily.length - 1);
  const peak = Math.max(...daily.map(row => row.views));
  const step = Math.max(1, Math.ceil(peak / 4));
  const week = daily.length === 7;
  const describe = (i: number) => {
    const { date, views } = daily[i];
    return `${fullDate.format(new Date(date))} · ${views.toLocaleString('en-IN')} ${views === 1 ? 'view' : 'views'}`;
  };

  return (
    <figure className="glass-panel p-4 sm:p-6" aria-label="Page views by day">
      <figcaption className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Daily page views</h2>
        <output className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--accent-text)]">
          {describe(selected)}
        </output>
      </figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 pb-7 text-xs text-[var(--muted)]">
        <div className="flex flex-col justify-between text-right leading-none" aria-hidden>
          {[4, 3, 2, 1, 0].map(n => <span key={n} className="h-0"><span className="block -translate-y-1/2">{(step * n).toLocaleString('en-IN')}</span></span>)}
        </div>
        <div className="relative flex h-48 sm:h-56" role="group" aria-label="Choose a day to see its views">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            {[0, 1, 2, 3, 4].map(n => <div key={n} className="border-t border-[var(--line)]" />)}
          </div>
          {daily.map(({ date, views }, i) => (
            <button key={date} type="button" aria-label={describe(i)} aria-pressed={selected === i}
              onClick={() => setSelected(i)} onFocus={() => setSelected(i)} onMouseEnter={() => setSelected(i)}
              className="relative flex min-w-0 flex-1 items-end justify-center rounded focus-visible:z-10">
              <span aria-hidden className={`block max-w-14 rounded-t-[4px] ${week ? 'w-3/5' : 'w-3/4'} ${selected === i
                ? 'bg-[var(--accent-text)]' : 'bg-[#88ade4] dark:bg-[#466dac]'}`}
                style={{ height: views / (step * 4) * 100 + '%', minHeight: views ? 3 : 0 }} />
              {(week || i % 7 === 0) && (
                <span className="absolute top-full mt-3 whitespace-nowrap text-[10px] sm:text-xs" aria-hidden>
                  {week ? weekday.format(new Date(date)) : Number(date.slice(-2))}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}
