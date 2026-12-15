import PortalSignIn from '@/components/PortalSignIn';

export const metadata = { title: 'Team sign in' };

export default function LoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  return <PortalSignIn portal="team" searchParams={searchParams} />;
}
