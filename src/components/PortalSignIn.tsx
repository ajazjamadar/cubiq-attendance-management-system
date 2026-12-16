import AuthFrame from '@/components/AuthFrame';
import { SignInForm } from '@/components/AuthForms';
import type { Portal } from '@/lib/roles';

const copy = {
  team: { title: 'Welcome back.', description: 'Sign in with the employee or supervisor credentials issued by your administrator.' },
  admin: { title: 'Admin sign in', description: 'Use your Admin credentials to manage people, sites and attendance.' },
  administrator: { title: 'Master Administrator sign in', description: 'Use your Master Administrator credentials to manage accounts and system settings.' },
};

export default function PortalSignIn({ portal, searchParams }: {
  portal: Portal;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const { title, description } = copy[portal];

  return (
    <AuthFrame portal={portal} title={title} description={description}>
      <SignInForm portal={portal} next={typeof searchParams.redirect === 'string' ? searchParams.redirect : undefined} loggedOut={searchParams.loggedOut === '1'} />
    </AuthFrame>
  );
}
