import PortalSignIn from '@/components/PortalSignIn';

export const metadata = { title: 'Admin sign in' };

export default function AdminLoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  return <PortalSignIn portal="admin" searchParams={searchParams} />;
}
