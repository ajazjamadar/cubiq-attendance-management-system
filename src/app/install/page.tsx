import Link from 'next/link';
import { Smartphone } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { InstallSection } from '@/components/PublicSections';

export const metadata = { title: 'Install App', description: 'Add CUBIQ OPS to your Android or iPhone home screen.' };

const guides = [
  ['Android', 'Open CUBIQ OPS in Chrome.', 'Select Install App or open the browser menu and select Add to Home screen.', 'Confirm the installation.', 'Launch CUBIQ OPS from your home screen.'],
  ['iPhone', 'Open CUBIQ OPS in Safari.', 'Tap Share.', 'Choose Add to Home Screen and confirm with Add.', 'Launch CUBIQ OPS from your home screen.'],
];

export default function InstallPage() {
  return <div className="cubiq-site">
    <PublicHeader current="/install" />
    <main id="main-content" className="ops-content">
      <InstallSection page />
      <section className="site-width site-section" id="instructions">
        <div className="ops-pair">
          {guides.map(([device, ...steps]) => <article className="site-card" key={device}>
            <Smartphone aria-hidden /><h2>{device}</h2>
            <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
          </article>)}
        </div>
        <Link href="/help" className="site-text-link">Need help installing? Visit the Help Centre →</Link>
      </section>
    </main>
    <PublicFooter />
  </div>;
}
