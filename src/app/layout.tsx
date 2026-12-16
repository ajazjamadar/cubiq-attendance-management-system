import type { Metadata, Viewport } from 'next';
import './globals.css';
import './design.css';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import ErrorTrackerInit from '@/components/ErrorTrackerInit';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f5f8' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1D20' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://cubiq-attendance.vercel.app'),
  title: {
    template: '%s | CUBIQ Attendance',
    default: 'CUBIQ Attendance & Site Management System',
  },
  description:
    'Enterprise GPS Geofenced Attendance, Automated Shift Classification & Salary Payroll Platform for CUBIQ Interior & Modular.',
  applicationName: 'CUBIQ Attendance',
  authors: [{ name: 'MD Ejazuddin Jamadar', url: 'https://github.com/ajazjamadar' }],
  keywords: [
    'Attendance Management',
    'GPS Geofencing',
    'Payroll Calculator',
    'Site Supervision',
    'CUBIQ Interior',
  ],
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CUBIQ Attendance',
  },
  formatDetection: {
    telephone: true,
  },
  icons: {
    icon: [
      { url: '/brand/cubiq-symbol-light.svg', type: 'image/svg+xml' },
      { url: '/brand/cubiq-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/logo.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://cubiq-attendance-management-system.vercel.app',
    title: 'CUBIQ Attendance & Site Management System',
    description:
      'Enterprise GPS Geofenced Attendance, Automated Shift Classification & Salary Payroll Platform.',
    siteName: 'CUBIQ Attendance',
    images: [
      {
        url: '/logo-square.png',
        width: 512,
        height: 512,
        alt: 'CUBIQ Attendance Management System',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Capture Chrome's one-use event even before React hydrates.
              window.addEventListener('beforeinstallprompt', function (event) {
                event.preventDefault();
                window.cubiqInstallPrompt = event;
                window.cubiqInstalled = false;
              });
              window.addEventListener('appinstalled', function () {
                window.cubiqInstallPrompt = undefined;
                window.cubiqInstalled = true;
              });
              if ('serviceWorker' in navigator && window.isSecureContext) {
                navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function (error) {
                  console.warn('CUBIQ app registration failed', error);
                });
              }
              try {
                const stored = localStorage.getItem('cubic_theme');
                if (stored === 'dark' || (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="antialiased selection:bg-brand-700 selection:text-white transition-colors duration-200">
        <AnalyticsTracker />
        <ErrorTrackerInit />
        {children}
      </body>
    </html>
  );
}
