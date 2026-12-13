import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CUBIQ Attendance & Site Management',
    short_name: 'CUBIQ Attendance',
    description: 'Enterprise GPS Geofenced Attendance & Automated Payroll Platform for CUBIQ Interior & Modular',
    start_url: '/',
    display: 'standalone',
    background_color: '#020617',
    theme_color: '#0d9488',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/logo.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/logo-square.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
