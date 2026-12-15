import Image from 'next/image';
import { KeyRound, ShieldCheck, UsersRound } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import type { Portal } from '@/lib/roles';

export default function AuthFrame({
  portal = 'team', title, description, children,
}: {
  portal?: Portal;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const illustration = portal === 'team'
    ? { label: 'Team workspace', heading: 'Stay connected to your work site.', photo: '/hero-supervisor.jpg', icon: UsersRound }
    : portal === 'admin'
      ? { label: 'Admin workspace', heading: 'Manage attendance across your sites.', photo: '/hero-office.jpg', icon: ShieldCheck }
      : { label: 'Master Administrator', heading: 'Manage access across CUBIQ OPS.', photo: '/hero-office.jpg', icon: KeyRound };
  const Icon = illustration.icon;
  return (
    <div className="cubiq-site">
      <PublicHeader />
      <main className="site-width auth-main" id="main-content">
        <div className="auth-frame">
          <div className="auth-image" aria-hidden="true">
            <Image src={illustration.photo} alt="" fill sizes="(max-width: 800px) 1px, 470px" />
            <div>
              <p className="site-kicker">{illustration.label}</p>
              <strong>{illustration.heading}</strong>
            </div>
          </div>
          <section className="auth-content" aria-labelledby="auth-title">
            <span className="site-icon"><Icon size={22} aria-hidden="true" /></span>
            <h1 id="auth-title">{title}</h1>
            <p className="auth-description">{description}</p>
            {children}
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
