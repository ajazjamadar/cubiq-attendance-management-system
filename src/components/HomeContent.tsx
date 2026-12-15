import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarClock, Fingerprint, MapPin, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';

const capabilities = [
  { icon: MapPin, title: 'Site attendance', text: 'Verify check-ins and check-outs against the boundaries of each work site.' },
  { icon: CalendarClock, title: 'Shift review', text: 'Find missed punches, review exceptions and follow up on overtime.' },
  { icon: WalletCards, title: 'Payroll preparation', text: 'Calculate payable days and overtime from reviewed attendance records.' },
];

const workspaces = [
  { icon: UsersRound, name: 'Team workspace', text: 'For employees and site supervisors.', href: '/login' },
  { icon: ShieldCheck, name: 'Admin workspace', text: 'Manage people, sites, attendance and payroll.', href: '/admin-login' },
  { icon: Fingerprint, name: 'Master Administrator', text: 'Manage accounts, access and system settings.', href: '/administrator-login' },
];

export default function HomeContent() {
  return (
    <div className="cubiq-site">
      <PublicHeader home />
      <main id="main-content">
        <section className="site-width home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="site-kicker"><span /> Workforce operations</p>
            <h1 id="home-title">Attendance that<br className="hero-line-break" /> works <em>on site.</em></h1>
            <p className="home-hero-description">Track attendance where the work happens. Review shifts, manage your crews and prepare payroll in one workspace.</p>
            <div className="home-hero-actions">
              <Link href="/login" className="site-button">Open your workspace <ArrowRight size={19} /></Link>
              <a href="#features" className="site-button site-button-outline">Explore features <ArrowDown size={17} /></a>
            </div>
          </div>
          <figure className="home-hero-image">
            <Image src="/hero-office.jpg" alt="A site supervisor using a phone inside a finished modular office" fill priority sizes="(max-width: 800px) 92vw, 53vw" />
            <figcaption><MapPin size={18} /><span><strong>Site attendance</strong><small>Location-verified check-ins</small></span></figcaption>
          </figure>
        </section>

        <section id="features" className="site-width home-section" aria-labelledby="features-title">
          <div className="site-section-heading">
            <h2 id="features-title">From check-in to payroll.</h2>
            <p>Follow every shift across your work sites.</p>
          </div>
          <div className="site-card-grid">
            {capabilities.map(({ icon: Icon, title, text }) => (
              <article className="site-card" key={title}>
                <span className="site-icon"><Icon size={22} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="workspaces" className="home-workspaces" aria-labelledby="workspaces-title">
          <div className="site-width home-section">
            <div className="site-section-heading">
              <h2 id="workspaces-title">Choose your workspace.</h2>
            </div>
            <div className="site-card-grid">
              {workspaces.map(({ icon: Icon, name, text, href }) => (
                <Link href={href} className="site-card site-workspace-card" key={href}>
                  <span className="site-icon"><Icon size={22} aria-hidden="true" /></span>
                  <ArrowUpRight size={20} className="workspace-arrow" aria-hidden="true" />
                  <h3>{name}</h3>
                  <p>{text}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <PublicFooter home />
    </div>
  );
}
