import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';

export function PublicHeader({ home = false }: { home?: boolean }) {
  return (
    <header className="site-header">
      <div className="site-width site-header-inner">
        <Link href={home ? '#overview' : '/'} className="site-brand" aria-label="CUBIQ OPS home">
          <BrandMark size={34} />
          <span>CUBIQ<span className="site-brand-muted"> OPS</span></span>
        </Link>
        {home && (
          <nav className="site-nav" aria-label="Main navigation">
            <a href="#overview">Overview</a>
            <a href="#workspaces">Workspaces</a>
            <a href="#features">Features</a>
          </nav>
        )}
        <div className="site-header-actions">
          <InstallAppButton />
          <ThemeToggle />
          {home ? (
            <Link href="/login" className="site-button site-button-compact">Sign in <ArrowUpRight size={15} /></Link>
          ) : (
            <Link href="/#workspaces" className="site-nav-link">All workspaces</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="site-width">
        <InstallAppButton footer />
      </div>
      <div className="site-width site-footer-inner">
        <Link href="/" className="site-brand" aria-label="CUBIQ OPS home">
          <BrandMark size={26} />
          <span>CUBIQ<span className="site-brand-muted"> OPS</span></span>
        </Link>
        <nav aria-label="Footer navigation">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
        <span>© {new Date().getFullYear()} CUBIQ Interior &amp; Modular</span>
      </div>
    </footer>
  );
}
