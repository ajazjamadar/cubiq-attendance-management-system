import Link from 'next/link';
import { CalendarDays, ChartColumn, Eye } from 'lucide-react';
import KpiCard from '@/components/ui/KpiCard';
import PageHeader from '@/components/ui/PageHeader';
import { getPageViewReport } from '@/lib/db';
import { requireWorkspacePage } from '@/lib/rls';
import DailyViews from './DailyViews';

export const metadata = { title: 'Platform analytics' };

function Breakdown({ title, items, total }: {
  title: string;
  items: { name: string; views: number }[];
  total: number;
}) {
  return (
    <section className="glass-panel min-w-0 p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      <ol className="mt-5 space-y-4">
        {items.map(({ name, views }) => {
          const share = views / total;
          return (
            <li key={name}>
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                <span>{name}</span>
                <span className="whitespace-nowrap font-semibold">
                  {views.toLocaleString('en-IN')}
                  <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                    {share < 0.01 ? '<1%' : Math.round(share * 100) + '%'}
                  </span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]" aria-hidden>
                <div className="h-full min-w-[2px] rounded-full bg-[var(--accent-text)]" style={{ width: share * 100 + '%' }} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: { days?: string } }) {
  await requireWorkspacePage('admin');
  const days = searchParams.days === '30' ? 30 : 7;
  const report = await getPageViewReport(days);
  const today = report.daily[days - 1];
  const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const period = [report.daily[0], today].map(row => dateLabel.format(new Date(row.date))).join(' – ');

  return (
    <div className="space-y-5 tabular-nums text-[var(--ink)]">
      <PageHeader title="Platform analytics"
        description="See how often people open pages across the website and app. Repeat visits count too."
        actions={
          <nav aria-label="Date range" className="flex gap-1 rounded-xl bg-[var(--surface-alt)] p-1">
            {[7, 30].map(range => (
              <Link key={range} href={`/admin/analytics?days=${range}`} scroll={false}
                aria-current={days === range ? 'page' : undefined}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${days === range
                  ? 'bg-[var(--surface)] text-[var(--accent-text)] shadow-sm' : 'text-[var(--muted)]'}`}>
                Last {range} days
              </Link>
            ))}
          </nav>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
        <div className="col-span-2 sm:col-span-1">
          <KpiCard label="Total page views" value={report.total.toLocaleString('en-IN')} hint={period} icon={<Eye size={18} />} />
        </div>
        <KpiCard label="Today" value={today.views.toLocaleString('en-IN')} hint="Since midnight IST" icon={<CalendarDays size={18} />} />
        <KpiCard label="Daily average" value={(report.total / days).toLocaleString('en-IN', { maximumFractionDigits: 1 })}
          hint={`Over ${days} days`} icon={<ChartColumn size={18} />} />
      </div>
      {report.total > 0 ? (
        <>
          <DailyViews key={today.date + days} daily={report.daily} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Breakdown title="Most viewed pages" items={report.pages} total={report.total} />
            <Breakdown title="How people visit" items={report.devices} total={report.total} />
          </div>
        </>
      ) : (
        <section className="glass-panel px-5 py-12 text-center">
          <ChartColumn className="mx-auto mb-3 text-[var(--accent-text)]" aria-hidden />
          <h2 className="font-semibold">No page views recorded for this period</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Daily views and popular pages will appear here as people visit.</p>
        </section>
      )}
    </div>
  );
}
