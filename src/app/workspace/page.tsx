import Image from 'next/image';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { SignInForm } from '@/components/AuthForms';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import { getSession } from '@/lib/auth';
import { getPostLoginPath, SIGN_IN_PATH } from '@/lib/roles';

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to your CUBIQ OPS workspace.',
};

export default async function WorkspacePage({ searchParams }: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const session = await getSession();
  const next = typeof searchParams.redirect === 'string' ? searchParams.redirect : null;
  if (session) redirect(getPostLoginPath(session.role, next));

  return (
    <div className="cubiq-site auth-site">
      <PublicHeader current={SIGN_IN_PATH} />
      <main className="site-width auth-main" id="main-content">
        <div className="auth-frame">
          <div className="auth-image" aria-hidden="true">
            <Image src="/site-check-in.webp" alt="" fill priority unoptimized />
            <div>
              <p className="site-kicker">CUBIQ OPS</p>
              <strong>Every site.<br />Every shift.</strong>
            </div>
          </div>
          <section className="auth-content" aria-labelledby="auth-title">
            <span className="site-icon"><LockKeyhole size={22} aria-hidden /></span>
            <h1 id="auth-title">Welcome back</h1>
            <p className="auth-description">Sign in to open your workspace.</p>
            <SignInForm next={next} loggedOut={searchParams.loggedOut === '1'} />
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
