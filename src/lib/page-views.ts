import { getDateInTimeZone } from './date-utils';

export type PageViewCount = {
  day: string;
  path: string;
  device: string | null;
  views: number;
};

// Only show known page names. Recorded URLs may contain private or technical details.
const pages = new Map([
  ['/', 'Home'], ['/features', 'Features'], ['/about', 'About'],
  ['/workspace', 'Sign in'], ['/login', 'Sign in'], ['/admin-login', 'Sign in'],
  ['/administrator-login', 'Sign in'], ['/account', 'Account settings'],
  ['/admin', 'Overview'], ['/admin/employees', 'Employees'],
  ['/admin/supervisors', 'Supervisors'], ['/admin/locations', 'Work sites'],
  ['/admin/attendance', 'Attendance'], ['/admin/payroll', 'Payroll'],
  ['/admin/reports', 'Attendance export'], ['/admin/analytics', 'Platform analytics'],
  ['/employee', 'My attendance'], ['/supervisor', 'Field portal'],
  ['/supervisor/employees', 'Site employees'], ['/supervisor/history', 'Attendance history'],
  ['/terms', 'Terms'], ['/privacy', 'Privacy'],
]);

const devices = new Map([
  ['desktop', 'Computer'], ['mobile', 'Mobile browser'], ['pwa', 'Installed app'],
]);

export function viewPeriod(days: 7 | 30, now = new Date()) {
  const today = getDateInTimeZone('Asia/Kolkata', now);
  const midnight = Date.parse(today + 'T00:00:00+05:30');
  const start = midnight - (days - 1) * 86_400_000;
  return {
    since: new Date(start).toISOString(),
    until: now.toISOString(),
    dates: Array.from({ length: days }, (_, i) =>
      getDateInTimeZone('Asia/Kolkata', new Date(start + i * 86_400_000))),
  };
}

export function summarizeViews(dates: string[], rows: PageViewCount[]) {
  const daily = new Map(dates.map(date => [date, 0]));
  const byPage = new Map<string, number>();
  const byDevice = new Map<string, number>();
  let total = 0;
  for (const { day, views, path, device } of rows) {
    if (!daily.has(day)) continue;
    const pageName = pages.get(path.split(/[?#]/)[0]) || 'Other pages';
    const deviceName = devices.get(device || '') || 'Other';
    total += views;
    daily.set(day, daily.get(day)! + views);
    byPage.set(pageName, (byPage.get(pageName) || 0) + views);
    byDevice.set(deviceName, (byDevice.get(deviceName) || 0) + views);
  }
  const rank = (counts: Map<string, number>) =>
    Array.from(counts, ([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views);
  return {
    total,
    daily: Array.from(daily, ([date, views]) => ({ date, views })),
    pages: rank(byPage).slice(0, 5),
    devices: rank(byDevice),
  };
}
