'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, Menu, X } from 'lucide-react';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';
import './public-site.css';

const navigation = [
  ['/', 'Home'], ['/workspace', 'Workspace'], ['/features', 'Features'],
  ['/about', 'About'], ['/help', 'Help Centre'], ['/install', 'Install App'],
] as const;

function Brand() {
  return <Link href="/" className="site-brand" aria-label="CUBIQ OPS home">
    <BrandMark size={34} /><span>CUBIQ<span className="site-brand-muted"> OPS</span></span>
  </Link>;
}

export function PublicHeader({ current, workspaceHref }: {
  current?: typeof navigation[number][0];
  workspaceHref?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) menu.current?.querySelector('a')?.focus();
  }, [open]);
  return <header className="site-header ops-head" onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); }
  }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <a className="workspace-skip" href="#main-content">Skip to content</a>
    <div className="site-width site-header-inner">
      <Brand />
      <nav ref={menu} id="public-menu" className="site-nav" aria-label="Main navigation" data-open={open}>
        {navigation.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}
          aria-current={current === href ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <div className="site-header-actions">
        <ThemeToggle />
        <Link href="/install" className="install-button" aria-current={current === '/install' ? 'page' : undefined}>
          <Download size={16} aria-hidden />Install App
        </Link>
        {current !== '/workspace' && <Link href={workspaceHref ?? '/workspace'} className="site-button site-button-compact">
          {workspaceHref ? 'My workspace' : 'Sign in'} <ArrowUpRight size={15} aria-hidden />
        </Link>}
        <button className="theme-control menu-trigger" ref={trigger} type="button" aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open} aria-controls="public-menu" onClick={() => setOpen(!open)}>
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>
    </div>
  </header>;
}

const groups = [
  ['Platform', navigation.slice(0, 3)],
  ['Resources', [['/help', 'Help Centre'], ['/#faq', 'FAQs'], ['/install', 'Install App'], ['/help#support', 'Technical Support']]],
  ['Company', [['/about', 'About CUBIQ'], ['/about#founder', 'Leadership'], ['/about#technology', 'Technology & IT Operations']]],
] as const;

export function PublicFooter() {
  return <footer className="site-footer ops-footer">
    <div className="site-width">
      <div className="ops-links">
        <div><Brand /><strong>Workforce &amp; Site Operations</strong>
          <p>Attendance and payroll for the teams behind CUBIQ’s office interiors and modular furniture.</p>
        </div>
        {groups.map(([title, links]) => <nav key={title} aria-label={title}>
          <strong>{title}</strong>
          {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>)}
      </div>
      <div className="ops-legal">
        <span>© 2026 CUBIQ Interior &amp; Modular. All rights reserved.</span>
        <Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link>
        <span>Theme preference <ThemeToggle /></span>
      </div>
      <p className="ops-credit">Workplace scenes are AI illustrations. Product previews use sample data.</p>
    </div>
  </footer>;
}
