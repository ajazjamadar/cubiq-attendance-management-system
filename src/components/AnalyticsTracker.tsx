'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedRef = useRef<string>('');

  useEffect(() => {
    if (!pathname || lastTrackedRef.current === pathname) return;
    lastTrackedRef.current = pathname;

    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

    const isMobile =
      typeof window !== 'undefined' && /android|iphone|ipad|ipod|mobile/i.test(window.navigator.userAgent);

    const deviceType = isStandalone ? 'pwa' : isMobile ? 'mobile' : 'desktop';

    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'page_view',
        path: pathname,
        deviceType,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
