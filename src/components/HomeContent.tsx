import Link from 'next/link';
import { ArrowUpRight, CalendarClock, Fingerprint, MapPin, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import SiteHero from '@/components/SiteHero';

const capabilities = [
  { icon: MapPin, title: 'Location verification', text: 'Check in and out using GPS within the boundary of your assigned site.' },
  { icon: CalendarClock, title: 'Shift review', text: 'Spot missed punches, review hours and follow up on overtime requests.' },
  { icon: WalletCards, title: 'Payroll preparation', text: 'Calculate payable days and overtime from reviewed attendance records.' },
];

const workspaces = [
  { icon: UsersRound, name: 'Team', text: 'Check in and review shifts as an employee or site supervisor.', href: '/login' },
  { icon: ShieldCheck, name: 'Admin', text: 'Manage people, work sites, attendance and payroll.', href: '/admin-login' },
  { icon: Fingerprint, name: 'Master Administrator', text: 'Manage accounts, access and system settings.', href: '/administrator-login' },
];

export default function HomeContent() {
  return (
    <div className="cubiq-site" id="overview">
      <PublicHeader home />
      <main id="main-content">
        <SiteHero />
        <section id="workspaces" className="site-width home-section" aria-labelledby="workspaces-title">
          <h2 id="workspaces-title">Choose your workspace</h2>
          <div className="site-card-grid">
            {workspaces.map(({ icon: Icon, name, text, href }) => (
              <Link href={href} className="site-card site-workspace-card" key={href}>
                <span className="site-icon"><Icon size={25} aria-hidden="true" /></span>
                <div>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </div>
                <ArrowUpRight size={20} className="workspace-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
        <section id="features" className="home-features" aria-labelledby="features-title">
          <div className="site-width home-section">
            <p className="site-kicker">Features</p>
            <h2 id="features-title">From check-in to payroll</h2>
            <div className="site-card-grid">
              {capabilities.map(({ icon: Icon, title, text }) => (
                <article key={title}>
                  <Icon size={28} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
