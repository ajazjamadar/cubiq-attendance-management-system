import Link from 'next/link';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { InstallCode } from './HomeTools';
import InstallAppButton from './InstallAppButton';
import { Device } from './Previews';
import WorkplacePhoto, { type Scene } from './WorkplacePhoto';

export type Tile = readonly [LucideIcon, string, string];
export type Environment = readonly [Scene, string, string];

export function Heading({ label, title, text }: { label: string; title: string; text?: string }) {
  return <div className="ops-heading">
    <p className="site-kicker">{label}</p><h2>{title}</h2>{text && <p>{text}</p>}
  </div>;
}

export function Tiles({ items, plain = false }: { items: readonly Tile[]; plain?: boolean }) {
  return <div className={plain ? 'ops-four plain' : 'ops-four'}>
    {items.map(([Icon, title, text]) => <article key={title} className={plain ? '' : 'site-card'}>
      <span className="site-icon"><Icon size={23} aria-hidden /></span>
      <h3>{title}</h3><p>{text}</p>
    </article>)}
  </div>;
}

export function Environments({ items }: { items: readonly Environment[] }) {
  return <div className="ops-gallery">
    {items.map(([scene, title, description]) => <article key={scene}>
      <div className="ops-picture"><WorkplacePhoto scene={scene} /></div>
      <h3>{title}</h3><p>{description}</p>
    </article>)}
  </div>;
}

export function InstallSection({ page = false }: { page?: boolean }) {
  const Title = page ? 'h1' : 'h2';
  return <section className="ops-install site-width site-section ops-pair" id="install">
    <div>
      <p className="site-kicker">Install the app</p>
      <Title>{page ? 'CUBIQ OPS. Always within reach.' : 'Your workspace. Wherever work happens.'}</Title>
      <p>Open CUBIQ OPS directly from your phone’s home screen and stay connected to your workday.</p>
      <div className="ops-scan">
        <InstallCode />
        <div><p>Scan to open the installation guide on your phone.</p>
          <InstallAppButton />
          <Link className="site-text-link" href={page ? '#instructions' : '/install#instructions'}>Android and iPhone instructions <ArrowRight size={15} aria-hidden /></Link>
        </div>
      </div>
    </div>
    <div className="ops-composite">
      <div className="ops-picture"><WorkplacePhoto scene="phone" priority={page} /></div>
      <Device screen="supervisor" />
    </div>
  </section>;
}

export function Closing({ href = '/workspace' }: { href?: string }) {
  return <section className="ops-closing">
    <WorkplacePhoto scene="panorama" />
    <div className="site-width">
      <h2>Every site. Every shift. Connected.</h2>
      <p>A unified digital workspace for the people behind CUBIQ.</p>
      <Link href={href} className="site-button">Open Workspace <ArrowRight size={17} aria-hidden /></Link>
    </div>
  </section>;
}
