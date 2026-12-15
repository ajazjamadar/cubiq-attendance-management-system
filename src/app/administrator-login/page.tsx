import PortalSignIn from '@/components/PortalSignIn';

export const metadata = { title: 'Master Administrator sign in' };

export default function AdministratorLoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  return <PortalSignIn portal="administrator" searchParams={searchParams} />;
}
