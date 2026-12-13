import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CUBIQ OPS — Attendance & Payroll',
    short_name: 'CUBIQ OPS',
    description:
      'Site Attendance, Geofence Verification & Payroll Platform for CUBIQ Interior & Modular',
    start_url: '/',
    display: 'standalone',
    background_color: '#121416',
    theme_color: '#C2410C',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/brand/cubiq-symbol-light.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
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
