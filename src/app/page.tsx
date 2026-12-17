import { isActiveSite } from '@/lib/sites';
import Link from 'next/link';
import { ArrowRight, BriefcaseBusiness, CalendarCheck, ChartNoAxesCombined, ClipboardList, Clock3, ClockAlert, FileLock2, Fingerprint, LockKeyhole, MapPinCheck, Timer, UsersRound, Wallet } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import SiteHero from '@/components/SiteHero';
import { Closing, Environments, Heading, InstallSection, Tiles, type Tile } from '@/components/PublicSections';
import { Device, Tour } from '@/components/Previews';
import WorkplacePhoto from '@/components/WorkplacePhoto';
import HelpTopics from '@/components/HelpTopics';
import { RefreshStats } from '@/components/HomeTools';
import { getSession } from '@/lib/auth';
import { getAllEmployees, getAllLocations, getAttendanceRecords } from '@/lib/db';
import { getRoleHome, isAdminOrHigher } from '@/lib/roles';
import { getDateInTimeZone } from '@/lib/date-utils';
import type { AuthSession } from '@/types';
import styles from './home.module.css';

export const metadata = {
  title: { absolute: 'CUBIQ OPS | Workforce & Site Operations' },
  description: 'Connect attendance, working hours, overtime and payroll preparation across CUBIQ Interior & Modular work sites.',
};

const steps = [
  ['Sign in', 'Open your assigned workspace.'],
  ['Verify location', 'Confirm your work site using GPS.'],
  ['Record attendance', 'Check employees in and out.'],
  ['Review working hours', 'Check the hours for each completed shift.'],
  ['Review overtime', 'Resolve exceptions and review extra time.'],
  ['Prepare payroll', 'Use reviewed attendance to prepare pay.'],
];

const capabilities: Tile[] = [
  [CalendarCheck, 'Attendance management', 'Record arrivals and departures for each shift.'],
  [MapPinCheck, 'GPS verification', 'Check each entry against the assigned site boundary.'],
  [UsersRound, 'Workforce management', 'Organise employees by work site and job.'],
  [Timer, 'Multiple shifts', 'Record a return to work as a separate shift.'],
  [Clock3, 'Working hours', 'Review the time worked across completed shifts.'],
  [ClipboardList, 'Overtime management', 'Review requests and approve eligible hours.'],
  [ClockAlert, 'Attendance exceptions', 'Spot open shifts and missing check-outs.'],
  [Wallet, 'Payroll preparation', 'Prepare pay from reviewed attendance.'],
  [ChartNoAxesCombined, 'Reports', 'Filter and export attendance records.'],
  [Fingerprint, 'Role-based access', 'Show each person the tools their role allows.'],
];

async function SiteStats({ session }: { session: AuthSession }) {
  const admin = isAdminOrHigher(session.role);
  if (!admin && session.role !== 'SUPERVISOR') return null;
  const [sites, people] = await Promise.all([getAllLocations(), getAllEmployees()]);
  const dates = new Map(sites
    .filter(s => isActiveSite(s) && (admin || s.supervisor_id === session.user_id))
    .map(s => [s.location_id, getDateInTimeZone(s.timezone)]));
  const employees = new Map(people
    .filter(e => e.status === 'ACTIVE' && dates.has(e.location_id))
    .map(e => [e.employee_id, dates.get(e.location_id)]));
  const logs = await Promise.all([...new Set(dates.values())].map(day => getAttendanceRecords(day)));
  const attendance = logs.flat().filter(r => r.status !== 'ABSENT' && employees.get(r.employee_id) === r.date);
  return (
    <section className={`site-width ${styles.stats}`} aria-label="Live site statistics">
      <RefreshStats />
      <h2>{admin ? 'Across all sites' : 'Your assigned sites'}<small>Updated every minute</small></h2>
      <p><strong>{employees.size}</strong>Active employees</p>
      <p><strong>{dates.size}</strong>Active work sites</p>
      <p><strong>{attendance.length}</strong>Check-ins today</p>
    </section>
  );
}

export default async function PublicHomePage() {
  const session = await getSession();
  const workspaceHref = session ? getRoleHome(session.role) : undefined;
  return (
    <div className="cubiq-site">
      <PublicHeader current="/" workspaceHref={workspaceHref} />
      <main id="main-content" className="ops-content">
        <SiteHero name={session?.name} workspaceHref={workspaceHref} />
        {session && <SiteStats session={session} />}
        <section className="site-width site-section">
          <Heading label="Platform overview" title="One platform. Connected operations." text="Everything your workforce needs, from the first check-in to payroll preparation." />
          <Tiles items={[
            [CalendarCheck, 'Attendance', 'Record daily attendance with shift check-ins and check-outs.'],
            [BriefcaseBusiness, 'Site operations', 'Verify the assigned work site using GPS.'],
            [Clock3, 'Working hours', 'Review completed shifts and track overtime.'],
            [Wallet, 'Payroll', 'Review payable hours and prepare employee payroll.'],
          ]} />
        </section>
        <section className="site-width site-section">
          <Heading label="Work environments" title="From the office floor to the management desk." text="CUBIQ OPS connects the people working on-site with the teams managing operations." />
          <Environments items={[
            ['workstations', 'Modular workstations', 'Track shifts as teams assemble and fit each desk.'],
            ['cabin-install', 'Executive cabins', 'Coordinate the people fitting custom cabinetry and furniture.'],
            ['crew', 'Corporate interiors', 'Review attendance throughout an office fit-out.'],
            ['conference', 'Meeting rooms', 'Keep furniture installation teams on the same schedule.'],
            ['tablet', 'Site operations', 'Share a clear record of the day with management.'],
          ]} />
        </section>
        <section className="site-width site-section">
          <Heading label="How it works" title="From arrival to payroll." />
          <ol className="ops-timeline">{steps.map(([title, description], i) =>
            <li key={title}><span>0{i + 1}</span><h3>{title}</h3><p>{description}</p></li>)}</ol>
        </section>
        <section className="ops-band">
          <div className="site-width site-section ops-center">
            <Heading label="Product experience" title="One connected workforce. Multiple perspectives." text="See what supervisors record on-site, what employees can review and how administrators prepare payroll." />
            <Tour />
            <Link href="/features" className="site-text-link">Explore All Features <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </section>
        <section className="site-width site-section">
          <Heading label="Core capabilities" title="Every working hour accounted for." />
          <div className="ops-bento">
            {capabilities.map(([Icon, title, description], i) => <article key={title} className="site-card">
              <Icon size={23} aria-hidden /><h3>{title}</h3><p>{description}</p>
              {i === 0 && <Device screen="hours" />}
              {i === 1 && <div className="ops-picture"><WorkplacePhoto scene="attendance" /></div>}
            </article>)}
          </div>
        </section>
        <section className="site-width site-section">
          <Heading label="Security & reliability" title="Built with trust at its core." />
          <Tiles plain items={[
            [LockKeyhole, 'Secure authentication', 'A login ID and password protect workspace access.'],
            [Fingerprint, 'Role-based permissions', 'Each account opens the tools assigned to its role.'],
            [FileLock2, 'Protected records', 'Employees see their own records. Supervisors work within assigned sites.'],
            [MapPinCheck, 'Location verification', 'A fresh GPS reading verifies the device at check-in and check-out.'],
          ]} />
        </section>
        <section className="site-width site-section ops-pair">
          <div className="ops-duo"><div className="ops-picture"><WorkplacePhoto scene="completed" /></div><div className="ops-picture"><WorkplacePhoto scene="plans" /></div></div>
          <div>
            <Heading label="About CUBIQ" title="We build workspaces. Technology connects our workforce." />
            <p>CUBIQ Interior &amp; Modular creates modern offices with modular furniture, custom workstations and coordinated on-site installation.</p>
            <p>CUBIQ OPS brings site operations, attendance, working hours and payroll preparation into one workspace.</p>
            <Link href="/about" className="site-text-link">Discover CUBIQ <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </section>
        <div className="ops-band"><InstallSection /></div>
        <section className="site-width site-section ops-faq" id="faq">
          <div><Heading label="Frequently asked questions" title="Everything you need to know." /><Link href="/help" className="site-text-link">Visit the Help Centre →</Link></div>
          <HelpTopics />
        </section>
        <Closing href={workspaceHref} />
      </main>
      <PublicFooter />
    </div>
  );
}
