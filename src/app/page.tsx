import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import SiteHero from '@/components/SiteHero';

export default function PublicHomePage() {
  return (
    <div className="cubiq-site">
      <PublicHeader current="/" />
      <main id="main-content" className="home-main">
        <SiteHero />
      </main>
      <PublicFooter />
    </div>
  );
}
