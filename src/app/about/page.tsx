import Image from 'next/image';
import { ArrowDown, ChevronDown } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { getSession } from '@/lib/auth';
import { getRoleHome } from '@/lib/roles';
import styles from './about.module.css';

const title = 'About CUBIQ Interior & Modular';
const description = 'CUBIQ Interior & Modular designs and builds modern office interiors, modular furniture and custom workstations.';

export const metadata = {
  title,
  description,
  openGraph: { title, description, url: '/about', type: 'website' },
};

const companyDetails = [
  {
    title: 'What We Do',
    items: [
      'Corporate Office Interiors',
      'Modular Office Furniture',
      'Customized Workstations',
      'Commercial Interior Solutions',
      'Office Space Planning',
      'Conference & Meeting Room Solutions',
      'Executive Cabins & Office Partitions',
      'Customized Furniture Solutions',
      'Interior Project Execution & Installation',
    ],
  },
  {
    title: 'Our Vision',
    text: 'To become a trusted name in workspace and interior solutions by creating innovative, functional and inspiring environments that redefine the modern workplace.',
  },
  {
    title: 'Our Mission',
    text: 'To deliver high-quality, customized interior and modular solutions through thoughtful design, skilled craftsmanship, efficient execution and a customer-first approach.',
  },
  {
    title: 'Our Core Values',
    items: [
      'Quality & Craftsmanship',
      'Innovation & Functionality',
      'Customer Commitment',
      'Integrity & Transparency',
      'Operational Excellence',
      'Continuous Improvement',
    ],
  },
];

export default async function AboutPage() {
  const session = await getSession();

  return (
    <div className="cubiq-site">
      <PublicHeader current="/about" workspaceHref={session ? getRoleHome(session.role) : undefined} />
      <main id="main-content">
        <section className={styles.hero} aria-labelledby="about-title">
          <div className={`site-width ${styles.heroInner}`}>
            <div>
              <p className="site-kicker">About CUBIQ Interior &amp; Modular</p>
              <h1 id="about-title">Building Spaces.<br /><span>Transforming Workplaces.</span></h1>
              <p className={styles.intro}>
                CUBIQ Interior &amp; Modular specializes in modern office environments, modular furniture,
                workstations and customized interiors.
              </p>
              <a className={styles.jump} href="#founder">Meet our founder <ArrowDown size={17} aria-hidden /></a>
            </div>
            <Image className={styles.drawing} src="/about/workspace.svg" alt="" width={700} height={540} priority />
          </div>
        </section>

        <section className={`site-width ${styles.company}`} aria-labelledby="company-title">
          <div className={styles.copy}>
            <h2 id="company-title">Creating spaces that work better, feel better and inspire more.</h2>
            <p>
              From individual workstations to complete office interiors, we combine contemporary design,
              practical layouts and skilled craftsmanship. We plan each space around the people who use
              it, helping teams work productively while reflecting the identity of their organization.
            </p>
            <p>
              We use technology to coordinate projects from design through installation, making efficient
              use of space and creating sustainable workplaces that can adapt as businesses grow.
            </p>
          </div>
          <div className={styles.details}>
            {companyDetails.map(({ title, items, text }) => (
              <details key={title}>
                <summary>{title}<ChevronDown size={20} aria-hidden /></summary>
                {items ? (
                  <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
                ) : <p>{text}</p>}
              </details>
            ))}
          </div>
        </section>

        <section className={styles.founder} id="founder" aria-labelledby="founder-name">
          <div className={`site-width ${styles.profile}`}>
            <Image src="/about/md-afnan.webp" alt="Md Afnan" width={1100} height={1100} unoptimized />
            <div className={styles.copy}>
              <p className={`site-kicker ${styles.label}`}>Meet Our Founder</p>
              <h2 id="founder-name">Md Afnan</h2>
              <p className={styles.role}>Founder &amp; Chief Executive Officer — CUBIQ Interior &amp; Modular</p>
              <p>
                Md Afnan leads CUBIQ’s strategy, business development and operations. His vision is to
                turn conventional offices into modern, functional spaces that inspire the people who work there.
              </p>
              <p>
                He puts clients at the center of each project, emphasizing quality craftsmanship,
                efficient execution and lasting relationships. Under his leadership, CUBIQ uses modern
                technology to bring design and installation closer together and improve day-to-day operations.
              </p>
              <p>
                His goal is to build a trusted workspace brand known for professionalism, consistent
                quality and lasting value for businesses.
              </p>
              <p className={styles.motto}>Driven by vision. Defined by quality. Built on trust.</p>
            </div>
          </div>
        </section>

        <section className={`site-width site-card ${styles.developer}`} aria-labelledby="developer-name">
          <Image src="/about/md-ejazuddin-jamadar.webp" alt="Md Ejazuddin Jamadar" width={112} height={112} unoptimized />
          <div>
            <p className={`site-kicker ${styles.label}`}>About the Developer</p>
            <h2 id="developer-name">Md Ejazuddin Jamadar</h2>
            <p className={styles.role}>Software &amp; Platform Engineer | IT &amp; Technical Operations</p>
          </div>
          <p className={styles.brief}>
            Ejazuddin develops and maintains CUBIQ’s digital platforms. He manages cloud infrastructure
            and security, improves application performance, automates business processes and provides technical support.
          </p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
