'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';

export function RefreshStats() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);
  return null;
}

export function InstallCode() {
  const [url, setUrl] = useState('https://cubiq-attendance-management-system.vercel.app/install');
  useEffect(() => {
    if (window.location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      setUrl(window.location.origin + '/install');
    }
  }, []);
  return (
    <a href={url} aria-label="Open CUBIQ OPS on this device">
      <QRCodeSVG value={url} size={144} marginSize={4} level="M" fgColor="#101f38" title="Scan to open CUBIQ OPS" />
    </a>
  );
}
