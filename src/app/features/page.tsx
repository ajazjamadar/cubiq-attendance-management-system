import Link from 'next/link';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { Device, type Screen } from '@/components/Previews';
import WorkplacePhoto from '@/components/WorkplacePhoto';
import { Closing } from '@/components/PublicSections';

export const metadata = { title: 'Features', description: 'Explore site verification, attendance, working hours, overtime review, payroll and reporting in CUBIQ OPS.' };

const features: [Screen, string, string][] = [
  ['hours', 'Attendance management', 'Supervisors check employees in when work starts and out when they leave. Administrators can review each entry in the daily log.'],
  ['supervisor', 'GPS site verification', 'The field portal checks the device location against the assigned site at check-in and check-out. Each site has a boundary of up to 100 metres.'],
  ['people', 'Workforce management', 'Keep employee details, designations and work site assignments together. Filter the directory to find the people at a particular site.'],
  ['records', 'Shift management', 'Employees can review their check-in and check-out times. If they return later, supervisors can start a new shift after the first one closes.'],
  ['overtime', 'Overtime management', 'Review the date, reason and hours on each request. Approve eligible time or send an entry back for correction.'],
  ['shifts', 'Attendance exceptions', 'Find open shifts in attendance history. Confirm the missing finish time with the team before closing a shift.'],
  ['payroll', 'Payroll preparation', 'Review attendance, payable days and overtime for the pay period. Administrators can prepare payroll and generate payslips.'],
  ['reports', 'Reports', 'Filter by date, review employee or supervisor records and export the attendance data you need as a CSV file.'],
  ['signin', 'Secure access', 'Everyone uses one sign-in form. Employees see their own records, supervisors manage assigned sites and administrators review operations.'],
];

export default function FeaturesPage() {
  return <div className="cubiq-site">
    <PublicHeader current="/features" />
    <main id="main-content" className="ops-content">
      <section className="site-width site-section ops-pair">
        <div className="site-intro">
          <p className="site-kicker">Features</p><h1>Designed around your workday.</h1>
          <p>Explore the tools that keep CUBIQ’s workforce connected, organised and ready for each shift.</p>
        </div>
        <div className="ops-composite">
          <div className="ops-picture"><WorkplacePhoto scene="attendance" priority /></div>
          <Device screen="records" />
        </div>
      </section>
      <div className="site-width ops-features">
        {features.map(([screen, title, text], i) => <section key={screen} className="site-section ops-pair">
          <div>
            <p className="site-kicker">0{i + 1} / 09</p><h2>{title}</h2>
            <p>{text}</p>
            <a href={'/previews/' + screen + '.webp'} className="site-text-link" target="_blank" rel="noreferrer">View {title.toLowerCase()} preview ↗</a>
          </div>
          <div className="ops-stage">
            {screen === 'supervisor' && <div className="ops-picture"><WorkplacePhoto scene="inspection" /></div>}
            <Device screen={screen} />
          </div>
        </section>)}
      </div>
      <p className="site-width ops-note">Previews use sample data. <Link href="/help" className="site-text-link">Read the Help Centre →</Link></p>
      <Closing />
    </main>
    <PublicFooter />
  </div>;
}
