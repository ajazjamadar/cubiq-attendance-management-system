import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Fingerprint, LockKeyhole, MapPinCheck, UserRoundCheck, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import SiteHero from '@/components/SiteHero';
import InstallAppButton from '@/components/InstallAppButton';
import { InstallCode, RefreshStats } from '@/components/HomeTools';
import { getSession } from '@/lib/auth';
import { getAllEmployees, getAllLocations, getAttendanceRecords } from '@/lib/db';
import { getRoleHome, isAdminOrHigher } from '@/lib/roles';
import { getDateInTimeZone } from '@/lib/date-utils';
import type { AuthSession } from '@/types';
import styles from './home.module.css';

const steps = [
  { icon: UserRoundCheck, title: 'Sign in', text: 'Choose your workspace and use the login ID your administrator gave you.' },
  { icon: MapPinCheck, title: 'Record each shift', text: 'Supervisors verify their location, check workers in and check them out when they leave.' },
  { icon: ClipboardCheck, title: 'Review hours', text: 'Employees can see their shifts. Admins review hours and overtime before preparing payroll.' },
];

const questions = [
  ['Which sign-in page should I use?', 'Employees and supervisors share the first sign-in option on the Workspace page. Admins and Master Administrators each have a separate sign-in page.'],
  ['How do I recover my login details?', 'Contact your administrator for a new login ID or password. Your attendance history stays linked to your account.'],
  ['Why does the app need my location?', 'The field portal uses GPS to check that a supervisor is at the assigned work site. Allow location access in your browser, then select Refresh GPS if the reading is out of date.'],
  ['Can I have more than one shift in a day?', 'Yes. Your supervisor can select Check out next to your name, then Check in again when you return. Your attendance history shows each shift separately.'],
  ['What if a check-out is missing?', 'Tell your supervisor or administrator the date and time you finished. They can close the open shift in the attendance log. Employees can view their own records but cannot change them.'],
];

async function SiteStats({ session }: { session: AuthSession }) {
  const admin = isAdminOrHigher(session.role);
  if (!admin && session.role !== 'SUPERVISOR') return null;
  const [sites, people] = await Promise.all([getAllLocations(), getAllEmployees()]);
  const dates = new Map(sites
    .filter(s => s.status !== 'INACTIVE' && (admin || s.supervisor_id === session.user_id))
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
      <main id="main-content" className={styles.home}>
        <SiteHero name={session?.name} workspaceHref={workspaceHref} />
        {session && <SiteStats session={session} />}
        <section className={`site-width ${styles.section}`} aria-labelledby="process">
          <p className="site-kicker">How it works</p>
          <h2 id="process">From arrival to payroll</h2>
          <ol className={styles.steps}>
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <div><Icon size={27} aria-hidden /><span>0{i + 1}</span></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.preview} aria-labelledby="preview">
          <div className={`site-width ${styles.section} ${styles.split}`}>
            <div>
              <p className="site-kicker">Product preview</p>
              <h2 id="preview">One team, two views</h2>
              <p>Supervisors record attendance on their phones. In the office, admins can see who arrived, which shifts are open and where a check-out is missing.</p>
              <Link href="/features" className="site-text-link">Explore all features <ArrowRight size={16} aria-hidden /></Link>
            </div>
            <figure>
              <div className={styles.devices}>
                <Image className={styles.desktop} src="/previews/overview.webp" alt="Admin overview with attendance totals and open shifts" width={1390} height={890} unoptimized />
                <Image className={styles.phone} src="/previews/field.webp" alt="Mobile supervisor view showing site verification and check-out" width={390} height={844} unoptimized />
              </div>
              <figcaption>Dashboard previews use sample data.</figcaption>
            </figure>
          </div>
        </section>

        <section className={`site-width ${styles.security}`} aria-label="Attendance safeguards">
          <div><ShieldCheck aria-hidden /><h3>GPS verification</h3><p>Site boundaries help supervisors confirm location when recording attendance.</p></div>
          <div><Fingerprint aria-hidden /><h3>Role-based access</h3><p>Supervisors manage their assigned sites. Employees see their own records.</p></div>
          <div><LockKeyhole aria-hidden /><h3>Protected records</h3><p>Signed sessions and server checks restrict who can view or change attendance.</p></div>
        </section>

        <section className={styles.install} aria-labelledby="install">
          <div className={`site-width ${styles.section}`}>
            <div>
              <p className="site-kicker">Install the app</p>
              <h2 id="install">Take CUBIQ OPS to the site</h2>
              <p>Scan the code to open the app on your phone. On iPhone, open it in Safari and choose Share, then Add to Home Screen.</p>
              <InstallAppButton />
            </div>
            <InstallCode />
          </div>
        </section>

        <section id="faq" className={`site-width ${styles.section} ${styles.split}`} aria-labelledby="questions">
          <div>
            <p className="site-kicker">FAQ</p>
            <h2 id="questions">Common questions</h2>
          </div>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}<ChevronDown size={18} aria-hidden /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter home />
    </div>
  );
}
