'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Download, LoaderCircle } from 'lucide-react';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    cubiqInstallPrompt?: InstallPrompt;
    cubiqInstalled?: boolean;
    cubiqInstalling?: boolean;
  }
}

type InstallNavigator = Navigator & { install?: () => Promise<unknown> };

function browserHint() {
  if (/android/i.test(navigator.userAgent)) {
    return 'In Chrome, tap the menu, then Add to Home screen and Install.';
  }
  if (/Edg\//.test(navigator.userAgent)) {
    return 'In Edge, open the Apps menu and choose Install this site as an app.';
  }
  return 'Open this page in Chrome or Edge and select the install icon in the address bar.';
}

export default function InstallAppButton({ footer = false }: { footer?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios || !window.isSecureContext || window.top !== window) return;

    const standalone = window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
    const update = () => {
      setBusy(Boolean(window.cubiqInstalling));
      setVisible(!standalone.matches && !window.cubiqInstalled);
    };
    const onPrompt = () => {
      setHint('');
      update();
    };
    update();
    window.addEventListener('cubiq-install-change', update);
    standalone.addEventListener('change', update);
    window.addEventListener('appinstalled', update);
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => {
      window.removeEventListener('cubiq-install-change', update);
      standalone.removeEventListener('change', update);
      window.removeEventListener('appinstalled', update);
      window.removeEventListener('beforeinstallprompt', onPrompt);
    };
  }, []);

  async function install() {
    if (window.cubiqInstalling || window.cubiqInstalled) return;
    const prompt = window.cubiqInstallPrompt;
    const browser = navigator as InstallNavigator;
    setHint('');
    // Both buttons share the same single-use browser prompt.
    window.cubiqInstalling = true;
    window.dispatchEvent(new Event('cubiq-install-change'));
    try {
      // Invoke the browser synchronously within the click's user activation.
      if (prompt) {
        window.cubiqInstallPrompt = undefined;
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === 'dismissed') return;
      } else if (typeof browser.install === 'function') {
        await browser.install();
      } else {
        // Browser policy can delay or suppress the programmatic prompt.
        setHint(browserHint());
        return;
      }
      window.cubiqInstalled = true;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setHint(browserHint());
      }
    } finally {
      window.cubiqInstalling = false;
      window.dispatchEvent(new Event('cubiq-install-change'));
    }
  }

  if (!visible) return null;

  return (
    <div className={footer ? 'install-control install-panel' : 'install-control'}>
      {footer && (
        <div className="install-panel-info">
          <Image src="/brand/cubiq-192.png" alt="" width={48} height={48} unoptimized />
          <div>
            <strong>CUBIQ OPS</strong>
            <p>Progressive web app for Android and desktop</p>
          </div>
        </div>
      )}
      <button type="button" className="install-button" onClick={install} disabled={busy}
        onBlur={() => setHint('')} onKeyDown={event => { if (event.key === 'Escape') setHint(''); }}
        title="Install CUBIQ OPS">
        {busy ? <LoaderCircle size={16} aria-hidden className="animate-spin" /> : <Download size={16} aria-hidden />}
        {footer ? 'Download app' : 'Install App'}
      </button>
      {hint && <p className="install-hint" role="status">{hint}</p>}
    </div>
  );
}
