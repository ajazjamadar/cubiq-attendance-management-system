import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CUBIQ OPS — Attendance & Payroll',
    short_name: 'CUBIQ OPS',
    description:
      'Site Attendance, Geofence Verification & Payroll Platform for CUBIQ Interior & Modular',
    id: '/',
    scope: '/',
    start_url: '/',
    display: 'standalone',
    background_color: '#1C1D20',
    theme_color: '#17458F',
    prefer_related_applications: false,
    icons: [
      {
        src: '/brand/cubiq-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/cubiq-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/cubiq-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
