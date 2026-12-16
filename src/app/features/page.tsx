import Link from 'next/link';
import { ArrowRight, CalendarClock, ClipboardList, MapPin, Timer, UsersRound, WalletCards } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';

const description = 'CUBIQ OPS is an attendance and payroll app for teams working across multiple sites. Supervisors record shifts, employees can check their hours, and admins use reviewed records to prepare payroll.';

export const metadata = {
  title: 'Features',
  description,
};

const features = [
  { icon: MapPin, title: 'GPS check-in', text: 'Verify that supervisors are within the assigned site boundary when they record attendance.' },
  { icon: CalendarClock, title: 'Shift history', text: 'Review check-in and check-out times, daily hours and missed punches.' },
  { icon: Timer, title: 'Overtime review', text: 'Review overtime requests and approve eligible hours before payroll.' },
  { icon: UsersRound, title: 'People and sites', text: 'Assign employees and supervisors to work sites and manage their access.' },
  { icon: ClipboardList, title: 'Daily site reports', text: 'Keep track of completed work and see what is still pending at each site.' },
  { icon: WalletCards, title: 'Payroll preparation', text: 'Calculate payable days and overtime from attendance records and generate payslips.' },
];

export default function FeaturesPage() {
  return (
    <div className="cubiq-site">
      <PublicHeader current="/features" />
      <main id="main-content" className="site-width site-section">
        <div className="site-intro">
          <p className="site-kicker">Features</p>
          <h1>From check-in to payroll</h1>
          <p>{description}</p>
        </div>
        <div className="site-card-grid site-features">
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <Icon size={27} aria-hidden />
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <Link href="/workspace" className="site-button">Open workspace <ArrowRight size={18} aria-hidden /></Link>
      </main>
      <PublicFooter />
    </div>
  );
}
