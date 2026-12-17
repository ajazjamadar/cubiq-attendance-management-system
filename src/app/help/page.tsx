import Link from 'next/link';
import { PublicFooter, PublicHeader } from '@/components/PublicSite';
import HelpTopics from '@/components/HelpTopics';

export const metadata = { title: 'Help Centre', description: 'Get help with CUBIQ OPS access, GPS, attendance, overtime, payroll and app installation.' };

export default function HelpPage() {
  return <div className="cubiq-site">
    <PublicHeader current="/help" />
    <main className="site-width site-section ops-guide" id="main-content">
      <div className="site-intro"><p className="site-kicker">Help Centre</p><h1>How can we help you?</h1></div>
      <HelpTopics search />
      <section id="support" className="site-card">
        <h2>Need help signing in?</h2>
        <p>Ask your CUBIQ administrator to confirm your login ID, reset your password or check that your account is active. For technical support, share the error message with your supervisor or administrator.</p>
        <Link className="site-text-link" href="/workspace">Return to sign in →</Link>
      </section>
    </main>
    <PublicFooter />
  </div>;
}
