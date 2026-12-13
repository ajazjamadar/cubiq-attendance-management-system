import type { Metadata, Viewport } from 'next';
import './globals.css';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import ErrorTrackerInit from '@/components/ErrorTrackerInit';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FF5A1F' },
    { media: '(prefers-color-scheme: dark)', color: '#090A0C' },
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
      { url: '/favicon.ico' },
      { url: '/logo.png', sizes: '192x192', type: 'image/png' },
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
        url: '/logo-full.png',
        width: 1200,
        height: 630,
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
        <script
          dangerouslySetInnerHTML={{
            __html: `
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
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css"
          integrity="sha512-Zcn6HvY/4ddh052033010b93ca35251648a80415309605330833075252062534"
          crossOrigin=""
        />
      </head>
      <body className="antialiased text-storm-900 dark:text-storm-50 bg-storm-50 dark:bg-matte-950 selection:bg-safety-500 selection:text-white transition-colors duration-200">
        <AnalyticsTracker />
        <ErrorTrackerInit />
        {children}
      </body>
    </html>
  );
}
