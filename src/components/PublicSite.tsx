import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppButton from '@/components/InstallAppButton';

const navigation = [
  { href: '/', label: 'Home' },
  { href: '/workspace', label: 'Workspace' },
  { href: '/features', label: 'Features' },
  { href: '/about', label: 'About' },
] as const;

export function PublicHeader({ current, workspaceHref }: {
  current?: typeof navigation[number]['href'];
  workspaceHref?: string;
}) {
  return (
    <header className="site-header">
      <div className="site-width site-header-inner">
        <Link href="/" className="site-brand" aria-label="CUBIQ OPS home">
          <BrandMark size={34} />
          <span>CUBIQ<span className="site-brand-muted"> OPS</span></span>
        </Link>
        {current && (
          <nav className="site-nav" aria-label="Main navigation">
            {navigation.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
        )}
        <div className="site-header-actions">
          <InstallAppButton />
          <ThemeToggle />
          {!current ? (
            <Link href="/workspace" className="site-nav-link">All workspaces</Link>
          ) : (current !== '/workspace' || workspaceHref) && (
            <Link href={workspaceHref ?? '/workspace'} className="site-button site-button-compact">
              {workspaceHref ? 'My workspace' : 'Sign in'} <ArrowUpRight size={15} aria-hidden />
            </Link>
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
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
        <span>© {new Date().getFullYear()} CUBIQ Interior &amp; Modular</span>
      </div>
    </footer>
  );
}
