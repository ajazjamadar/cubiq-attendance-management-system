import Image from 'next/image';
import Link from 'next/link';
import { ClipboardCheck, Focus, Lightbulb, Ruler } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { Environments, Heading, Tiles } from '@/components/PublicSections';
import WorkplacePhoto from '@/components/WorkplacePhoto';
import { getSession } from '@/lib/auth';
import { getRoleHome } from '@/lib/roles';
import styles from './about.module.css';

const title = 'About CUBIQ Interior & Modular';
const description = 'CUBIQ Interior & Modular designs and builds modern office interiors, modular furniture and custom workstations.';
export const metadata = { title, description, openGraph: { title, description, url: '/about', type: 'website' } };

const profiles = [
  {
    id: 'founder', label: 'Leadership', name: 'Md Afnan', image: 'md-afnan', role: 'Founder & Chief Executive Officer',
    paragraphs: [
      'Md Afnan leads CUBIQ Interior & Modular. His focus is on creating functional workspaces, delivering quality interiors and improving how projects run.',
      'He brings customer requirements, business development and project execution together, coordinating the teams responsible for each stage of an installation.',
    ],
  },
  {
    id: 'technology', label: 'Technology & IT Operations', name: 'Md Ejazuddin Jamadar', image: 'md-ejazuddin-jamadar', role: 'Software & Platform Engineer',
    paragraphs: [
      'Ejazuddin oversees CUBIQ’s technology and IT operations. He develops and maintains internal software, manages cloud infrastructure and deployments, and automates routine tasks.',
      'Through CUBIQ OPS, he focuses on building reliable, secure systems that simplify workforce management as the company grows.',
    ],
  },
];

export default async function AboutPage() {
  const session = await getSession();
  return <div className="cubiq-site">
    <PublicHeader current="/about" workspaceHref={session ? getRoleHome(session.role) : undefined} />
    <main id="main-content" className="ops-content">
      <section className={styles.hero}>
        <WorkplacePhoto scene="panorama" priority />
        <div className="site-width site-intro">
          <p className="site-kicker">CUBIQ Interior &amp; Modular</p>
          <h1>Building better workspaces. Enabling smarter operations.</h1>
          <p>CUBIQ brings together modular furniture, interior solutions and technology to support modern working environments.</p>
        </div>
      </section>
      <section className="site-width site-section ops-pair">
        <div className="ops-picture"><WorkplacePhoto scene="crew" /></div>
        <div>
          <Heading label="About the company" title="CUBIQ Interior & Modular" />
          <p>We create contemporary offices that help people concentrate, collaborate and make good use of the space around them.</p>
          <p>From modular workstations to executive cabins, our teams bring furniture, partitions and interior finishes together on-site. We plan each installation around the way the business uses its space.</p>
        </div>
      </section>
      <section className="site-width site-section">
        <Heading label="Our services" title="What we do." />
        <Environments items={[
          ['completed', 'Modular workstations', 'Adaptable desks and layouts for growing teams.'],
          ['crew', 'Corporate interiors', 'Coordinated fit-outs for professional spaces.'],
          ['cabin', 'Executive cabins', 'Private offices with purpose-built desks and storage.'],
          ['conference', 'Meeting rooms', 'Furniture for presentations and team discussions.'],
          ['cabin-install', 'Office furniture', 'Storage and work surfaces fitted to each room.'],
          ['partitions', 'Modular partitions', 'Flexible divisions for focused and shared work.'],
          ['plans', 'Site execution', 'Planning and coordination from drawings to installation.'],
        ]} />
      </section>
      <div className="ops-band">
        <section className="site-width site-section">
          <Heading label="Vision & approach" title="Creating spaces that work better." text="We want workplaces to adapt as businesses grow, so people can stay productive and work together comfortably." />
          <Tiles plain items={[
            [Focus, 'Quality', 'Attention to every detail.'],
            [Ruler, 'Functionality', 'Practical solutions for daily work.'],
            [ClipboardCheck, 'Execution', 'Coordinated site operations.'],
            [Lightbulb, 'Innovation', 'Technology that supports each team.'],
          ]} />
        </section>
      </div>
      {profiles.map(profile => <section className={'site-width site-section ' + styles.profile} id={profile.id} key={profile.id}>
        <Image src={'/about/' + profile.image + '.webp'} alt={profile.name} width={460} height={460} unoptimized />
        <div>
          <Heading label={profile.label} title={profile.name} />
          <strong>{profile.role}</strong>
          {profile.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </section>)}
      <section className="site-width site-section ops-pair">
        <div>
          <Heading label="About CUBIQ OPS" title="Technology built around our operations." />
          <p>CUBIQ OPS is our internal workforce platform. It connects field teams, supervisors and management through a shared record of attendance, site verification, working hours and overtime.</p>
          <p>With those records in one place, our teams can resolve missing entries and prepare payroll.</p>
          <Link className="site-text-link" href="/features">Explore features →</Link>
        </div>
        <div className="ops-picture"><WorkplacePhoto scene="tablet" /></div>
      </section>
    </main>
    <PublicFooter />
  </div>;
}
